import type { Metadata } from "next";
import { requirePermission } from "@/lib/auth/guards";
import { prisma } from "@/lib/prisma";
import { audit } from "@/lib/audit";
import { can } from "@/lib/auth/rbac";
import { isLeadStatus } from "@/lib/leads";
import { LeadsWorkspace, type LeadDto } from "@/components/leads/LeadsWorkspace";

export const metadata: Metadata = {
  title: "Leads — Track Leads",
};

type SearchParams = { status?: string; q?: string; scope?: string };

export default async function LeadsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const session = await requirePermission("leads.view.own");
  const sp = await searchParams;

  const status = sp.status && isLeadStatus(sp.status) ? sp.status : "ALL";
  const q = (sp.q ?? "").trim().slice(0, 100);
  const viewAll = can(session.role, "leads.view.all");
  const wantAll = viewAll && sp.scope !== "mine";

  const ownWhere = { OR: [{ ownerId: session.sub }, { createdById: session.sub }] };
  const where = {
    ...(wantAll ? {} : ownWhere),
    ...(status !== "ALL" ? { status } : {}),
    ...(q
      ? {
          OR: [
            { name: { contains: q, mode: "insensitive" as const } },
            { phone: { contains: q, mode: "insensitive" as const } },
            { email: { contains: q, mode: "insensitive" as const } },
            { company: { contains: q, mode: "insensitive" as const } },
          ],
        }
      : {}),
  };

  const [leads, rawCounts, assignable] = await Promise.all([
    prisma.lead.findMany({
      where,
      orderBy: { updatedAt: "desc" },
      take: 300,
      include: {
        owner: { select: { id: true, name: true } },
        createdBy: { select: { id: true, name: true } },
      },
    }),
    prisma.lead.groupBy({
      by: ["status"],
      _count: { _all: true },
      where: wantAll ? {} : ownWhere,
    }),
    viewAll
      ? prisma.user.findMany({
          where: { status: "ACTIVE" },
          orderBy: { name: "asc" },
          select: { id: true, name: true, role: true },
        })
      : Promise.resolve([]),
    audit({
      action: "LEADS_VIEWED",
      category: "ACCESS",
      actor: { id: session.sub, email: session.email, role: session.role },
      entity: "LeadsWorkspace",
      details: { scope: wantAll ? "all" : "mine", status, q: q || null },
    }),
  ]);

  const counts: Record<string, number> = {};
  let total = 0;
  for (const row of rawCounts) {
    counts[row.status] = row._count._all;
    total += row._count._all;
  }

  const canEditAny = can(session.role, "leads.update.any");
  const canDeleteAny = can(session.role, "leads.delete.any");

  const dtos: LeadDto[] = leads.map((lead) => {
    const isOwner = lead.ownerId === session.sub || lead.createdById === session.sub;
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
      createdAt: lead.createdAt.toISOString(),
      updatedAt: lead.updatedAt.toISOString(),
      canEdit: isOwner ? can(session.role, "leads.update.own") : canEditAny,
      canDelete: isOwner ? can(session.role, "leads.delete.own") : canDeleteAny,
    };
  });

  return (
    <LeadsWorkspace
      session={{ id: session.sub, name: session.name, role: session.role }}
      leads={dtos}
      counts={{ ...counts, ALL: total }}
      assignable={assignable}
      viewAll={viewAll}
      isAdmin={session.role === "ADMIN"}
      filters={{ status, q, scope: wantAll ? "all" : "mine" }}
    />
  );
}
