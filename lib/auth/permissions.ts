import "server-only";
import { prisma } from "@/lib/prisma";
import { can, GRANTABLE, type Permission } from "./rbac";
import type { SessionPayload } from "./session";

/**
 * Effective permission check: role matrix first, then individual grants
 * (UserPermission rows an admin handed out on top of the role).
 *
 * Use this everywhere a *server* action/page needs a permission that may be
 * granted per-user; role-only checks can keep using the sync `can()`.
 */
export async function hasPermission(
  session: SessionPayload | null | undefined,
  permission: Permission,
): Promise<boolean> {
  if (!session || session.status !== "ACTIVE") return false;
  if (can(session.role, permission)) return true;
  if (!GRANTABLE.includes(permission)) return false;
  const grant = await prisma.userPermission.findUnique({
    where: { userId_permission: { userId: session.sub, permission } },
    select: { id: true },
  });
  return Boolean(grant);
}

/** All individual grants held by a user (for UI + audit). */
export async function getGrants(userId: string): Promise<string[]> {
  const rows = await prisma.userPermission.findMany({
    where: { userId },
    select: { permission: true },
  });
  return rows.map((r) => r.permission);
}

/** Replace a user's individual grants with the given list (admin only). */
export async function setGrants(
  userId: string,
  permissions: string[],
  grantedBy: string,
): Promise<string[]> {
  const wanted = [...new Set(permissions)].filter((p): p is Permission =>
    (GRANTABLE as string[]).includes(p),
  );
  const current = await getGrants(userId);
  const toAdd = wanted.filter((p) => !current.includes(p));
  const toRemove = current.filter((p) => !(wanted as string[]).includes(p));

  if (toAdd.length || toRemove.length) {
    await prisma.$transaction([
      prisma.userPermission.deleteMany({
        where: { userId, permission: { in: toRemove } },
      }),
      ...toAdd.map((permission) =>
        prisma.userPermission.create({
          data: { userId, permission, grantedBy },
        }),
      ),
    ]);
  }
  return wanted;
}
