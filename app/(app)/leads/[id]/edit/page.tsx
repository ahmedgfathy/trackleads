import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/guards";
import { audit } from "@/lib/audit";
import { can, owns } from "@/lib/auth/rbac";
import { loadList } from "@/lib/dropdowns";
import { prisma } from "@/lib/prisma";
import { LeadForm, type LeadInitial } from "@/components/leads/LeadForm";

export const metadata: Metadata = {
  title: "Edit Lead — Track Leads",
};

export default async function EditLeadPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const session = await requireUser();

  const lead = await prisma.lead.findUnique({ where: { id } });
  if (!lead) notFound();

  const isOwner = owns(session, lead);
  const allowed = isOwner
    ? can(session.role, "leads.update.own")
    : can(session.role, "leads.update.any");
  if (!allowed) {
    await audit({
      action: "LEAD_ACCESS_DENIED",
      category: "SECURITY",
      result: "FAILURE",
      actor: { id: session.sub, email: session.email, role: session.role },
      entity: "Lead",
      entityId: id,
      details: { reason: "lead_edit_form" },
    });
    redirect("/leads");
  }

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
      action: "LEAD_EDIT_FORM_VIEWED",
      category: "ACCESS",
      actor: { id: session.sub, email: session.email, role: session.role },
      entity: "LeadForm",
      entityId: id,
    }),
  ]);

  const initial: LeadInitial = {
    id: lead.id,
    name: lead.name,
    phone: lead.phone,
    email: lead.email ?? "",
    company: lead.company ?? "",
    source: lead.source,
    status: lead.status,
    value: lead.value != null ? String(lead.value) : "",
    notes: lead.notes ?? "",
    ownerId: lead.ownerId ?? "",
  };

  return (
    <LeadForm
      mode="edit"
      initial={initial}
      statuses={statuses}
      sources={sources}
      assignable={assignable}
      canAssign={canAssign}
    />
  );
}
