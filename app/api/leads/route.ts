import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { audit } from "@/lib/audit";
import { can } from "@/lib/auth/rbac";
import { getSession } from "@/lib/auth/session";
import { isUsableValue } from "@/lib/dropdowns";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const createSchema = z.object({
  name: z.string().trim().min(1).max(120),
  phone: z.string().trim().max(40).default(""),
  email: z.string().trim().max(200).default(""),
  company: z.string().trim().max(120).default(""),
  source: z.string().default("manual"),
  status: z.string().default("NEW"),
  value: z.number().finite().min(0).nullable().optional(),
  notes: z.string().max(2000).default(""),
  ownerId: z.string().max(60).nullable().optional(),
});

async function requireActiveSession() {
  const session = await getSession();
  if (!session || session.status !== "ACTIVE") return null;
  return session;
}

/** WHERE clause enforcing row-level visibility for this session. */
function visibilityWhere(session: { sub: string; role: string }, viewAll: boolean) {
  if (viewAll) return {};
  return { OR: [{ ownerId: session.sub }, { createdById: session.sub }] };
}

export async function GET(req: Request) {
  try {
    const session = await requireActiveSession();
    if (!session) return NextResponse.json({ error: "forbidden" }, { status: 403 });

    const url = new URL(req.url);
    const status = url.searchParams.get("status");
    const q = (url.searchParams.get("q") ?? "").trim().slice(0, 100);
    const scope = url.searchParams.get("scope");

    const viewAll = can(session.role, "leads.view.all");
    const wantAll = viewAll && scope !== "mine";

    const where = {
      ...visibilityWhere(session, wantAll),
      ...(status ? { status } : {}),
      ...(q
        ? {
            OR: [
              { id: q },
              { name: { contains: q, mode: "insensitive" as const } },
              { phone: { contains: q, mode: "insensitive" as const } },
              { email: { contains: q, mode: "insensitive" as const } },
              { company: { contains: q, mode: "insensitive" as const } },
              { notes: { contains: q, mode: "insensitive" as const } },
              { owner: { name: { contains: q, mode: "insensitive" as const } } },
            ],
          }
        : {}),
    };

    const leads = await prisma.lead.findMany({
      where,
      orderBy: { updatedAt: "desc" },
      take: 300,
      include: {
        owner: { select: { id: true, name: true } },
        createdBy: { select: { id: true, name: true } },
      },
    });

    const canEditAny = can(session.role, "leads.update.any");
    const canDeleteAny = can(session.role, "leads.delete.any");

    return NextResponse.json({
      leads: leads.map((lead) => {
        const isOwner =
          lead.ownerId === session.sub || lead.createdById === session.sub;
        return {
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
          ownerName: lead.owner?.name ?? null,
          createdById: lead.createdById,
          createdAt: lead.createdAt.toISOString(),
          updatedAt: lead.updatedAt.toISOString(),
          canEdit: isOwner ? can(session.role, "leads.update.own") : canEditAny,
          canDelete: isOwner ? can(session.role, "leads.delete.own") : canDeleteAny,
        };
      }),
      viewAll,
    });
  } catch (error) {
    console.error("[leads list]", error);
    await audit({
      action: "ERROR_LEADS_LIST",
      category: "ERROR",
      result: "FAILURE",
      details: { error: error instanceof Error ? error.message : "unknown" },
      request: req,
    });
    return NextResponse.json({ error: "server" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const session = await requireActiveSession();
    if (!session) return NextResponse.json({ error: "forbidden" }, { status: 403 });

    if (!can(session.role, "leads.create")) {
      await audit({
        action: "LEAD_ACCESS_DENIED",
        category: "SECURITY",
        result: "FAILURE",
        actor: { id: session.sub, email: session.email, role: session.role },
        entity: "Lead",
        details: { reason: "leads.create" },
        request: req,
      });
      return NextResponse.json({ error: "forbidden" }, { status: 403 });
    }

    const parsed = createSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      await audit({
        action: "LEAD_CREATE_FAILED",
        category: "DATA",
        result: "FAILURE",
        actor: { id: session.sub, email: session.email, role: session.role },
        entity: "Lead",
        details: { reason: "invalid_request" },
        request: req,
      });
      return NextResponse.json({ error: "invalid" }, { status: 400 });
    }
    const data = parsed.data;

    const [statusOk, sourceOk] = await Promise.all([
      isUsableValue("status", data.status),
      isUsableValue("source", data.source),
    ]);
    if (!statusOk || !sourceOk) {
      return NextResponse.json({ error: "invalidEnum" }, { status: 400 });
    }
    if (data.email && !EMAIL_RE.test(data.email)) {
      return NextResponse.json({ error: "invalidEmail" }, { status: 400 });
    }

    // Row-level rule: agents without `leads.update.any` can only own their leads.
    let ownerId = data.ownerId ?? session.sub;
    if (!can(session.role, "leads.update.any")) {
      ownerId = session.sub;
    } else if (ownerId) {
      const assignee = await prisma.user.findUnique({ where: { id: ownerId } });
      if (!assignee) return NextResponse.json({ error: "badOwner" }, { status: 400 });
    }

    const lead = await prisma.lead.create({
      data: {
        name: data.name,
        phone: data.phone,
        email: data.email || null,
        company: data.company || null,
        source: data.source,
        status: data.status,
        value: data.value ?? null,
        notes: data.notes || null,
        ownerId,
        createdById: session.sub,
      },
    });

    await audit({
      action: "LEAD_CREATED",
      category: "DATA",
      actor: { id: session.sub, email: session.email, role: session.role },
      entity: "Lead",
      entityId: lead.id,
      details: { name: lead.name, phone: lead.phone, status: lead.status, ownerId },
      request: req,
    });

    return NextResponse.json({ ok: true, id: lead.id }, { status: 201 });
  } catch (error) {
    console.error("[leads create]", error);
    await audit({
      action: "ERROR_LEAD_CREATE",
      category: "ERROR",
      result: "FAILURE",
      details: { error: error instanceof Error ? error.message : "unknown" },
      request: req,
    });
    return NextResponse.json({ error: "server" }, { status: 500 });
  }
}
