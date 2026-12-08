import type { Metadata } from "next";
import { requirePermission } from "@/lib/auth/guards";
import { audit } from "@/lib/audit";
import { can } from "@/lib/auth/rbac";
import { loadList } from "@/lib/dropdowns";
import { prisma } from "@/lib/prisma";
import { LeadForm } from "@/components/leads/LeadForm";

export const metadata: Metadata = {
  title: "New Lead — Track Leads",
};

export default async function NewLeadPage() {
  const session = await requirePermission("leads.create");

  const canAssign = can(session.role, "leads.update.any");
  const [statuses, sources, assignable] = await Promise.all([
    loadList("status"),
    loadList("source"),
    canAssign
      ? prisma.user.findMany({
          where: { status: "ACTIVE" },
          orderBy: { name: "asc" },
          select: { id: true, name: true, role: true },
        })
      : Promise.resolve([]),
    audit({
      action: "LEAD_CREATE_FORM_VIEWED",
      category: "ACCESS",
      actor: { id: session.sub, email: session.email, role: session.role },
      entity: "LeadForm",
    }),
  ]);

  return (
    <LeadForm
      mode="create"
      statuses={statuses}
      sources={sources}
      assignable={assignable}
      canAssign={canAssign}
    />
  );
}
