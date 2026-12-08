import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { audit } from "@/lib/audit";
import { hasPermission } from "@/lib/auth/permissions";
import { getSession } from "@/lib/auth/session";
import { countLeadsUsing, isList, modelFor, type ListName } from "@/lib/dropdowns";

const updateSchema = z.object({
  labelEn: z.string().trim().min(1).max(60).optional(),
  labelAr: z.string().trim().min(1).max(60).optional(),
  color: z.string().trim().max(24).optional(),
  sortOrder: z.number().int().min(0).max(9999).optional(),
  active: z.boolean().optional(),
});

function model(list: ListName) {
  return modelFor(list);
}

async function guard(req: Request, listParam: string, key: string, action: string) {
  const session = await getSession();
  if (!session || session.status !== "ACTIVE" || !(await hasPermission(session, "dropdowns.manage"))) {
    await audit({
      action: "DROPDOWN_ACCESS_DENIED",
      category: "SECURITY",
      result: "FAILURE",
      actor: session ? { id: session.sub, email: session.email, role: session.role } : null,
      entity: "Dropdown",
      entityId: key,
      details: { reason: "dropdowns.manage", action, list: listParam },
      request: req,
    });
    return { error: NextResponse.json({ error: "forbidden" }, { status: 403 }) };
  }
  if (!isList(listParam)) {
    return { error: NextResponse.json({ error: "badList" }, { status: 400 }) };
  }
  return { session };
}

/** PATCH /api/admin/dropdowns/[list]/[key] — rename / recolor / reorder / toggle. */
export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ list: string; key: string }> },
) {
  const { list: listParam, key } = await params;
  try {
    const ctx = await guard(req, listParam, key, "update");
    if ("error" in ctx) return ctx.error;
    const { session } = ctx;

    const existing = await model(listParam as ListName).findUnique({ where: { key } });
    if (!existing) return NextResponse.json({ error: "notFound" }, { status: 404 });

    const parsed = updateSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: "invalid" }, { status: 400 });
    const data = parsed.data;
    if (Object.keys(data).length === 0) {
      return NextResponse.json({ ok: true, unchanged: true });
    }

    const next: Record<string, unknown> = {};
    if (data.labelEn !== undefined) next.labelEn = data.labelEn;
    if (data.labelAr !== undefined) next.labelAr = data.labelAr;
    if (data.color !== undefined && listParam === "status") next.color = data.color;
    if (data.sortOrder !== undefined) next.sortOrder = data.sortOrder;
    if (data.active !== undefined) next.active = data.active;

    const changed: Record<string, { from: unknown; to: unknown }> = {};
    for (const [field, to] of Object.entries(next)) {
      const from = (existing as unknown as Record<string, unknown>)[field];
      if (from !== to) changed[field] = { from, to };
    }
    if (Object.keys(changed).length === 0) {
      return NextResponse.json({ ok: true, unchanged: true });
    }

    await model(listParam as ListName).update({ where: { key }, data: next });

    await audit({
      action: "DROPDOWN_UPDATED",
      category: "DATA",
      actor: { id: session.sub, email: session.email, role: session.role },
      entity: listParam === "status" ? "LeadStatus" : "LeadSource",
      entityId: key,
      details: { list: listParam, changed },
      request: req,
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[dropdown update]", error);
    await audit({
      action: "ERROR_DROPDOWN_UPDATE",
      category: "ERROR",
      result: "FAILURE",
      details: { list: listParam, key, error: error instanceof Error ? error.message : "unknown" },
      request: req,
    });
    return NextResponse.json({ error: "server" }, { status: 500 });
  }
}

/** DELETE /api/admin/dropdowns/[list]/[key] — only when unused and not system. */
export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ list: string; key: string }> },
) {
  const { list: listParam, key } = await params;
  try {
    const ctx = await guard(req, listParam, key, "delete");
    if ("error" in ctx) return ctx.error;
    const { session } = ctx;

    const existing = await model(listParam as ListName).findUnique({ where: { key } });
    if (!existing) return NextResponse.json({ error: "notFound" }, { status: 404 });

    if (existing.system) {
      return NextResponse.json({ error: "system" }, { status: 409 });
    }

    const inUse = await countLeadsUsing(listParam as ListName, key);
    if (inUse > 0) {
      // Instead of failing silently, tell the client to merge the value first.
      return NextResponse.json({ error: "inUse", count: inUse }, { status: 409 });
    }

    await model(listParam as ListName).delete({ where: { key } });

    await audit({
      action: "DROPDOWN_DELETED",
      category: "DATA",
      actor: { id: session.sub, email: session.email, role: session.role },
      entity: listParam === "status" ? "LeadStatus" : "LeadSource",
      entityId: key,
      details: {
        list: listParam,
        snapshot: { key, labelEn: existing.labelEn, labelAr: existing.labelAr },
      },
      request: req,
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[dropdown delete]", error);
    await audit({
      action: "ERROR_DROPDOWN_DELETE",
      category: "ERROR",
      result: "FAILURE",
      details: { list: listParam, key, error: error instanceof Error ? error.message : "unknown" },
      request: req,
    });
    return NextResponse.json({ error: "server" }, { status: 500 });
  }
}
