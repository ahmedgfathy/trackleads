import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/guards";
import { hasPermission } from "@/lib/auth/permissions";
import { audit } from "@/lib/audit";
import { loadList } from "@/lib/dropdowns";
import { DropdownsPanel } from "@/components/admin/DropdownsPanel";

export const metadata: Metadata = {
  title: "Dropdown Lists — Track Leads",
};

export default async function DropdownsPage() {
  const session = await requireUser();

  // Grant-aware: admins hold this by role, others need an individual grant.
  if (!(await hasPermission(session, "dropdowns.manage"))) {
    await audit({
      action: "DROPDOWN_ACCESS_DENIED",
      category: "SECURITY",
      result: "FAILURE",
      actor: { id: session.sub, email: session.email, role: session.role },
      entity: "DropdownsConsole",
      details: { reason: "dropdowns.manage", via: "page" },
    });
    redirect("/dashboard");
  }

  const [statuses, sources] = await Promise.all([
    loadList("status", true),
    loadList("source", true),
    audit({
      action: "DROPDOWNS_CONSOLE_VIEWED",
      category: "ACCESS",
      actor: { id: session.sub, email: session.email, role: session.role },
      entity: "DropdownsConsole",
    }),
  ]);

  return <DropdownsPanel statuses={statuses} sources={sources} />;
}
