import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { audit } from "@/lib/audit";
import { hasPermission } from "@/lib/auth/permissions";
import { getSession } from "@/lib/auth/session";
import { isList, modelFor, reassignLeads, type ListName } from "@/lib/dropdowns";

const mergeSchema = z.object({ targetKey: z.string().trim().min(1).max(40) });

function model(list: ListName) {
  return modelFor(list);
}

/**
 * POST /api/admin/dropdowns/[list]/[key]/merge
 * Body: { targetKey } — moves every lead using [key] onto targetKey, then
 * deactivates [key] (row kept for audit/history).
 */
export async function POST(
  req: Request,
  { params }: { params: Promise<{ list: string; key: string }> },
) {
  const { list: listParam, key } = await params;
  try {
    const session = await getSession();
    if (!session || session.status !== "ACTIVE" || !(await hasPermission(session, "dropdowns.manage"))) {
      await audit({
        action: "DROPDOWN_ACCESS_DENIED",
        category: "SECURITY",
        result: "FAILURE",
        actor: session ? { id: session.sub, email: session.email, role: session.role } : null,
        entity: "Dropdown",
        entityId: key,
        details: { reason: "dropdowns.manage", action: "merge", list: listParam },
        request: req,
      });
      return NextResponse.json({ error: "forbidden" }, { status: 403 });
    }
    if (!isList(listParam)) return NextResponse.json({ error: "badList" }, { status: 400 });

    const source = await model(listParam as ListName).findUnique({ where: { key } });
    if (!source) return NextResponse.json({ error: "notFound" }, { status: 404 });

    const parsed = mergeSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: "invalid" }, { status: 400 });
    const targetKey = parsed.data.targetKey;

    if (targetKey === key) return NextResponse.json({ error: "sameTarget" }, { status: 400 });
    const target = await model(listParam as ListName).findUnique({ where: { key: targetKey } });
    if (!target) return NextResponse.json({ error: "targetNotFound" }, { status: 404 });
    if (!target.active) return NextResponse.json({ error: "targetInactive" }, { status: 400 });

    // Move all leads from the merged value onto the target value, then retire it.
    const moved = await reassignLeads(listParam as ListName, key, targetKey);
    await model(listParam as ListName).update({
      where: { key },
      data: { active: false },
    });

    await audit({
      action: "DROPDOWN_MERGED",
      category: "DATA",
      actor: { id: session.sub, email: session.email, role: session.role },
      entity: listParam === "status" ? "LeadStatus" : "LeadSource",
      entityId: key,
      details: {
        list: listParam,
        from: { key, labelEn: source.labelEn },
        into: { key: targetKey, labelEn: target.labelEn },
        leadsMoved: moved,
      },
      request: req,
    });

    return NextResponse.json({ ok: true, moved });
  } catch (error) {
    console.error("[dropdown merge]", error);
    await audit({
      action: "ERROR_DROPDOWN_MERGE",
      category: "ERROR",
      result: "FAILURE",
      details: { list: listParam, key, error: error instanceof Error ? error.message : "unknown" },
      request: req,
    });
    return NextResponse.json({ error: "server" }, { status: 500 });
  }
}
