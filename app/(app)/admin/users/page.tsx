import type { Metadata } from "next";
import { requirePermission } from "@/lib/auth/guards";
import { prisma } from "@/lib/prisma";
import { audit } from "@/lib/audit";
import { UsersPanel, type UserDto } from "@/components/admin/UsersPanel";

export const metadata: Metadata = {
  title: "User Management — Track Leads",
};

export default async function AdminUsersPage() {
  const session = await requirePermission("users.view");

  const [users, grants] = await Promise.all([
    prisma.user.findMany({
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        status: true,
        createdAt: true,
        _count: { select: { payments: true, leadsOwned: true } },
      },
    }),
    prisma.userPermission.findMany({ select: { userId: true, permission: true } }),
    audit({
      action: "USERS_CONSOLE_VIEWED",
      category: "ACCESS",
      actor: { id: session.sub, email: session.email, role: session.role },
      entity: "UsersConsole",
    }),
  ]);

  const permissions: Record<string, string[]> = {};
  for (const g of grants) {
    (permissions[g.userId] ??= []).push(g.permission);
  }

  const dtos: UserDto[] = users.map((u) => ({
    id: u.id,
    name: u.name,
    email: u.email,
    phone: u.phone,
    role: u.role,
    status: u.status,
    createdAt: u.createdAt.toISOString(),
    paymentCount: u._count.payments,
    leadCount: u._count.leadsOwned,
  }));

  return <UsersPanel currentUserId={session.sub} users={dtos} permissions={permissions} />;
}
