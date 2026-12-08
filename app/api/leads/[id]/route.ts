import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { audit } from "@/lib/audit";
import { can, owns } from "@/lib/auth/rbac";
import { getSession } from "@/lib/auth/session";
import { isUsableValue } from "@/lib/dropdowns";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const updateSchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  phone: z.string().trim().max(40).optional(),
  email: z.string().trim().max(200).optional(),
  company: z.string().trim().max(120).optional(),
  source: z.string().optional(),
  status: z.string().optional(),
  value: z.number().finite().min(0).nullable().optional(),
  notes: z.string().max(2000).optional(),
  ownerId: z.string().max(60).nullable().optional(),
});

async function loadContext(req: Request, id: string) {
  const session = await getSession();
  if (!session || session.status !== "ACTIVE") {
    return { error: NextResponse.json({ error: "forbidden" }, { status: 403 }) };
  }
  const lead = await prisma.lead.findUnique({ where: { id } });
  if (!lead) {
    return { error: NextResponse.json({ error: "notFound" }, { status: 404 }) };
  }
  const isOwner = owns(session, lead);
  return { session, lead, isOwner };
}

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const ctx = await loadContext(req, id);
    if ("error" in ctx) return ctx.error;
    const { session, lead, isOwner } = ctx;

    const viewAll = can(session!.role, "leads.view.all");
    if (!isOwner && !viewAll) {
      await audit({
        action: "LEAD_ACCESS_DENIED",
        category: "SECURITY",
        result: "FAILURE",
        actor: { id: session!.sub, email: session!.email, role: session!.role },
        entity: "Lead",
        entityId: id,
        details: { reason: "not_owner_no_leads.view.all" },
        request: req,
      });
      return NextResponse.json({ error: "forbidden" }, { status: 403 });
    }

    const owner = lead.ownerId
      ? await prisma.user.findUnique({
          where: { id: lead.ownerId },
          select: { id: true, name: true },
        })
      : null;

    return NextResponse.json({
      lead: {
        id: lead.id,
        name: lead.name,
        email: lead.email,
        phone: lead.phone,
        company: lead.company,
        source: lead.source,
        status: lead.status,
        value: lead.value,
        notes: lead.notes,
        ownerId: lead.ownerId,
        ownerName: owner?.name ?? null,
        createdById: lead.createdById,
        createdAt: lead.createdAt.toISOString(),
        updatedAt: lead.updatedAt.toISOString(),
      },
    });
  } catch (error) {
    console.error("[lead get]", error);
    await audit({
      action: "ERROR_LEAD_GET",
      category: "ERROR",
      result: "FAILURE",
      details: { error: error instanceof Error ? error.message : "unknown" },
      request: req,
    });
    return NextResponse.json({ error: "server" }, { status: 500 });
  }
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const ctx = await loadContext(req, id);
    if ("error" in ctx) return ctx.error;
    const { session, lead, isOwner } = ctx;

    const allowed = isOwner
      ? can(session!.role, "leads.update.own")
      : can(session!.role, "leads.update.any");
    if (!allowed) {
      await audit({
        action: "LEAD_ACCESS_DENIED",
        category: "SECURITY",
        result: "FAILURE",
        actor: { id: session!.sub, email: session!.email, role: session!.role },
        entity: "Lead",
        entityId: id,
        details: { reason: "leads.update" },
        request: req,
      });
      return NextResponse.json({ error: "forbidden" }, { status: 403 });
    }

    const parsed = updateSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ error: "invalid" }, { status: 400 });
    }
    const data = parsed.data;

    // Status/source must be active master-data values — unless the lead keeps
    // the value it already has (older rows may reference retired values).
    const statusOk =
      data.status === undefined ||
      data.status === lead.status ||
      (await isUsableValue("status", data.status));
    const sourceOk =
      data.source === undefined ||
      data.source === lead.source ||
      (await isUsableValue("source", data.source));
    if (!statusOk || !sourceOk) {
      return NextResponse.json({ error: "invalidEnum" }, { status: 400 });
    }
    if (data.email !== undefined && data.email !== "" && !EMAIL_RE.test(data.email)) {
      return NextResponse.json({ error: "invalidEmail" }, { status: 400 });
    }

    // Assignment rule: only privileged roles may assign leads to others.
    if (data.ownerId !== undefined && data.ownerId !== null) {
      if (!can(session!.role, "leads.update.any")) {
        await audit({
          action: "LEAD_ACCESS_DENIED",
          category: "SECURITY",
          result: "FAILURE",
          actor: { id: session!.sub, email: session!.email, role: session!.role },
          entity: "Lead",
          entityId: id,
          details: { reason: "reassign_requires_leads.update.any" },
          request: req,
        });
        return NextResponse.json({ error: "forbidden" }, { status: 403 });
      }
      const assignee = await prisma.user.findUnique({
        where: { id: data.ownerId },
        select: { id: true },
      });
      if (!assignee) return NextResponse.json({ error: "badOwner" }, { status: 400 });
    }

    const next = {
      ...(data.name !== undefined ? { name: data.name } : {}),
      ...(data.phone !== undefined ? { phone: data.phone } : {}),
      ...(data.email !== undefined ? { email: data.email || null } : {}),
      ...(data.company !== undefined ? { company: data.company || null } : {}),
      ...(data.source !== undefined ? { source: data.source } : {}),
      ...(data.status !== undefined ? { status: data.status } : {}),
      ...(data.value !== undefined ? { value: data.value } : {}),
      ...(data.notes !== undefined ? { notes: data.notes } : {}),
      ...(data.ownerId !== undefined ? { ownerId: data.ownerId } : {}),
    };

    // Before/after diff for the audit trail
    const changed: Record<string, { from: unknown; to: unknown }> = {};
    for (const [key, to] of Object.entries(next)) {
      const from = (lead as unknown as Record<string, unknown>)[key];
      if (JSON.stringify(from) !== JSON.stringify(to)) changed[key] = { from, to };
    }

    const updated = await prisma.lead.update({ where: { id }, data: next });

    await audit({
      action: "LEAD_UPDATED",
      category: "DATA",
      actor: { id: session!.sub, email: session!.email, role: session!.role },
      entity: "Lead",
      entityId: id,
      details: { name: updated.name, changed },
      request: req,
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[lead update]", error);
    await audit({
      action: "ERROR_LEAD_UPDATE",
      category: "ERROR",
      result: "FAILURE",
      details: { error: error instanceof Error ? error.message : "unknown" },
      request: req,
    });
    return NextResponse.json({ error: "server" }, { status: 500 });
  }
}

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const ctx = await loadContext(req, id);
    if ("error" in ctx) return ctx.error;
    const { session, lead, isOwner } = ctx;

    const allowed = isOwner
      ? can(session!.role, "leads.delete.own")
      : can(session!.role, "leads.delete.any");
    if (!allowed) {
      await audit({
        action: "LEAD_ACCESS_DENIED",
        category: "SECURITY",
        result: "FAILURE",
        actor: { id: session!.sub, email: session!.email, role: session!.role },
        entity: "Lead",
        entityId: id,
        details: { reason: "leads.delete" },
        request: req,
      });
      return NextResponse.json({ error: "forbidden" }, { status: 403 });
    }

    await prisma.lead.delete({ where: { id } });

    await audit({
      action: "LEAD_DELETED",
      category: "DATA",
      actor: { id: session!.sub, email: session!.email, role: session!.role },
      entity: "Lead",
      entityId: id,
      details: {
        snapshot: {
          name: lead.name,
          phone: lead.phone,
          email: lead.email,
          status: lead.status,
          ownerId: lead.ownerId,
        },
      },
      request: req,
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[lead delete]", error);
    await audit({
      action: "ERROR_LEAD_DELETE",
      category: "ERROR",
      result: "FAILURE",
      details: { error: error instanceof Error ? error.message : "unknown" },
      request: req,
    });
    return NextResponse.json({ error: "server" }, { status: 500 });
  }
}
