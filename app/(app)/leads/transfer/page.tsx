import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/guards";
import { audit } from "@/lib/audit";
import { hasPermission } from "@/lib/auth/permissions";
import { prisma } from "@/lib/prisma";
import { TransferPanel } from "@/components/leads/TransferPanel";

export const metadata: Metadata = {
  title: "Transfer Leads — Track Leads",
};

export default async function TransferPage() {
  const session = await requireUser();

  if (!(await hasPermission(session, "leads.transfer.any"))) {
    await audit({
      action: "LEADS_TRANSFER_DENIED",
      category: "SECURITY",
      result: "FAILURE",
      actor: { id: session.sub, email: session.email, role: session.role },
      entity: "LeadsTransfer",
      details: { reason: "leads.transfer.any", via: "page" },
    });
    redirect("/leads");
  }

  const [users, counts] = await Promise.all([
    prisma.user.findMany({
      where: { status: "ACTIVE" },
      orderBy: { name: "asc" },
      select: { id: true, name: true, email: true, role: true },
    }),
    prisma.lead.groupBy({ by: ["ownerId"], _count: { _all: true } }),
    audit({
      action: "LEADS_TRANSFER_VIEWED",
      category: "ACCESS",
      actor: { id: session.sub, email: session.email, role: session.role },
      entity: "LeadsTransfer",
    }),
  ]);

  const countByUser = new Map(counts.map((c) => [c.ownerId ?? "", c._count._all]));

  return (
    <TransferPanel
      currentUserId={session.sub}
      users={users.map((u) => ({
        id: u.id,
        name: u.name,
        email: u.email,
        role: u.role,
        leadCount: countByUser.get(u.id) ?? 0,
      }))}
    />
  );
}
