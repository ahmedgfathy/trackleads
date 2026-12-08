import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { audit } from "@/lib/audit";
import { hasPermission } from "@/lib/auth/permissions";
import { getSession } from "@/lib/auth/session";
import { isList, KEY_RE, slugKey } from "@/lib/dropdowns";

const createSchema = z.object({
  key: z.string().optional(),
  labelEn: z.string().trim().min(1).max(60),
  labelAr: z.string().trim().min(1).max(60),
  color: z.string().trim().max(24).optional(),
  sortOrder: z.number().int().min(0).max(9999).optional(),
});

/** POST /api/admin/dropdowns/[list] — add a value to a dropdown list. */
export async function POST(
  req: Request,
  { params }: { params: Promise<{ list: string }> },
) {
  const { list: listParam } = await params;
  try {
    const session = await getSession();
    if (!session || session.status !== "ACTIVE" || !(await hasPermission(session, "dropdowns.manage"))) {
      await audit({
        action: "DROPDOWN_ACCESS_DENIED",
        category: "SECURITY",
        result: "FAILURE",
        actor: session ? { id: session.sub, email: session.email, role: session.role } : null,
        entity: "Dropdown",
        details: { reason: "dropdowns.manage", action: "create", list: listParam },
        request: req,
      });
      return NextResponse.json({ error: "forbidden" }, { status: 403 });
    }
    if (!isList(listParam)) return NextResponse.json({ error: "badList" }, { status: 400 });

    const parsed = createSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: "invalid" }, { status: 400 });
    const data = parsed.data;

    const key = data.key?.trim() || slugKey(listParam, data.labelEn);
    if (!KEY_RE.test(key)) return NextResponse.json({ error: "badKey" }, { status: 400 });

    const existing =
      listParam === "status"
        ? await prisma.leadStatus.findUnique({ where: { key } })
        : await prisma.leadSource.findUnique({ where: { key } });
    if (existing) {
      return NextResponse.json({ error: "keyTaken" }, { status: 409 });
    }

    const sortOrder =
      data.sortOrder ??
      ((listParam === "status"
        ? await prisma.leadStatus.count()
        : await prisma.leadSource.count()) + 1) * 10;

    const row =
      listParam === "status"
        ? await prisma.leadStatus.create({
            data: {
              key,
              labelEn: data.labelEn,
              labelAr: data.labelAr,
              ...(listParam === "status" ? { color: data.color || "slate" } : {}),
              sortOrder,
            },
          })
        : await prisma.leadSource.create({
            data: { key, labelEn: data.labelEn, labelAr: data.labelAr, sortOrder },
          });

    await audit({
      action: "DROPDOWN_CREATED",
      category: "DATA",
      actor: { id: session.sub, email: session.email, role: session.role },
      entity: listParam === "status" ? "LeadStatus" : "LeadSource",
      entityId: row.key,
      details: { list: listParam, key: row.key, labelEn: row.labelEn, labelAr: row.labelAr },
      request: req,
    });

    return NextResponse.json({ ok: true, key: row.key }, { status: 201 });
  } catch (error) {
    console.error("[dropdown create]", error);
    await audit({
      action: "ERROR_DROPDOWN_CREATE",
      category: "ERROR",
      result: "FAILURE",
      details: { list: listParam, error: error instanceof Error ? error.message : "unknown" },
      request: req,
    });
    return NextResponse.json({ error: "server" }, { status: 500 });
  }
}
