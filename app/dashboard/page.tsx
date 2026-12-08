import type { Metadata } from "next";
import { requireUser } from "@/lib/auth/guards";
import { prisma } from "@/lib/prisma";
import { audit } from "@/lib/audit";
import { DashboardClient } from "@/components/dashboard/DashboardClient";

export const metadata: Metadata = {
  title: "Dashboard — Track Leads",
};

export default async function DashboardPage() {
  const session = await requireUser();

  const [notifications] = await Promise.all([
    prisma.notification
      .findMany({
        where: { userId: session.sub },
        orderBy: { createdAt: "desc" },
        take: 20,
      })
      .catch(() => []),
    audit({
      action: "DASHBOARD_VIEWED",
      category: "ACCESS",
      actor: { id: session.sub, email: session.email, role: session.role },
      entity: "Dashboard",
    }),
  ]);

  return (
    <DashboardClient
      name={session.name}
      isAdmin={session.role === "ADMIN"}
      notifications={notifications.map((n) => ({
        id: n.id,
        type: n.type,
        titleEn: n.titleEn,
        titleAr: n.titleAr,
        bodyEn: n.bodyEn,
        bodyAr: n.bodyAr,
        read: n.read,
        createdAt: n.createdAt.toISOString(),
      }))}
    />
  );
}
