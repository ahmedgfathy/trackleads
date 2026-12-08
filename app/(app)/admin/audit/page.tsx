import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth/guards";
import { prisma } from "@/lib/prisma";
import { audit } from "@/lib/audit";
import { AuditTrail, type AuditRowDto } from "@/components/admin/AuditTrail";

export const metadata: Metadata = {
  title: "Audit Trail — Track Leads",
};

const PAGE_SIZE = 50;
const CATEGORIES = [
  "ALL",
  "AUTH",
  "PAYMENT",
  "DATA",
  "SECURITY",
  "ERROR",
  "SETTINGS",
  "NOTIFICATION",
  "ACCESS",
];

type SearchParams = { category?: string; result?: string; q?: string; page?: string };

export default async function AuditPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const session = await requireAdmin();
  const sp = await searchParams;

  const category = CATEGORIES.includes(sp.category ?? "") ? (sp.category as string) : "ALL";
  const result = sp.result === "FAILURE" || sp.result === "SUCCESS" ? sp.result : "ALL";
  const q = (sp.q ?? "").trim().slice(0, 100);
  const page = Math.max(1, Number.parseInt(sp.page ?? "1", 10) || 1);

  const where = {
    ...(category !== "ALL" ? { category } : {}),
    ...(result !== "ALL" ? { result } : {}),
    ...(q
      ? {
          OR: [
            { actorEmail: { contains: q, mode: "insensitive" as const } },
            { entityId: { contains: q, mode: "insensitive" as const } },
            { action: { contains: q, mode: "insensitive" as const } },
            { entity: { contains: q, mode: "insensitive" as const } },
            { details: { contains: q, mode: "insensitive" as const } },
            { ip: { contains: q } },
            { actorRole: { contains: q, mode: "insensitive" as const } },
          ],
        }
      : {}),
  };

  const [rows, total, failures, allTime] = await Promise.all([
    prisma.auditLog.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: PAGE_SIZE,
      skip: (page - 1) * PAGE_SIZE,
    }),
    prisma.auditLog.count({ where }),
    prisma.auditLog.count({ where: { ...where, result: "FAILURE" } }),
    prisma.auditLog.count().catch(() => 0),
    audit({
      action: "ADMIN_AUDIT_VIEWED",
      category: "ACCESS",
      actor: { id: session.sub, email: session.email, role: session.role },
      entity: "AuditLog",
    }),
  ]);

  const dtos: AuditRowDto[] = rows.map((row) => ({
    id: row.id,
    action: row.action,
    category: row.category,
    result: row.result,
    actorEmail: row.actorEmail,
    actorRole: row.actorRole,
    entity: row.entity,
    entityId: row.entityId,
    ip: row.ip,
    details: row.details,
    createdAt: row.createdAt.toISOString(),
  }));

  return (
    <AuditTrail
      rows={dtos}
      stats={{ total, failures, allTime }}
      filters={{ category, result, q, page, pageSize: PAGE_SIZE }}
    />
  );
}
