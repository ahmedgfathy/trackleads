import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth/guards";
import { prisma } from "@/lib/prisma";
import { audit } from "@/lib/audit";
import { getSettings } from "@/lib/settings";
import { AdminConsole } from "@/components/admin/AdminConsole";

export const metadata: Metadata = {
  title: "Admin — Payment Verification — Track Leads",
};

export default async function AdminPage() {
  const session = await requireAdmin();

  const [payments, settings, userCount] = await Promise.all([
    prisma.payment.findMany({
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
    getSettings(),
    prisma.user.count({ where: { role: "USER" } }).catch(() => 0),
    audit({
      action: "ADMIN_CONSOLE_VIEWED",
      category: "ACCESS",
      actor: { id: session.sub, email: session.email, role: session.role },
      entity: "AdminConsole",
    }),
  ]);

  return (
    <AdminConsole
      adminName={session.name}
      settings={settings}
      stats={{
        total: payments.length,
        pending: payments.filter((p) => p.status === "PENDING" || p.status === "UNDER_REVIEW").length,
        users: userCount,
      }}
      payments={payments.map((p) => ({
        id: p.id,
        fullName: p.fullName,
        email: p.email,
        phone: p.phone,
        transactionRef: p.transactionRef,
        amount: p.amount ?? "",
        status: p.status,
        adminNotes: p.adminNotes,
        reviewedAt: p.reviewedAt?.toISOString() ?? null,
        createdAt: p.createdAt.toISOString(),
      }))}
    />
  );
}
