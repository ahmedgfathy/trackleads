import "server-only";
import { redirect } from "next/navigation";
import { can, type Permission } from "./rbac";
import { getSession, type SessionPayload } from "./session";

/** For pages that require a signed-in, activated user (or admin). */
export async function requireUser(): Promise<SessionPayload> {
  const session = await getSession();
  if (!session) redirect("/login");
  if (session.status !== "ACTIVE") redirect("/login");
  return session;
}

/** For admin-only pages. */
export async function requireAdmin(): Promise<SessionPayload> {
  const session = await getSession();
  if (!session) redirect("/login");
  if (session.role !== "ADMIN" || session.status !== "ACTIVE") redirect("/dashboard");
  return session;
}

/** For pages gated by an RBAC permission (unauthorized users go to dashboard). */
export async function requirePermission(permission: Permission): Promise<SessionPayload> {
  const session = await requireUser();
  if (!can(session.role, permission)) redirect("/dashboard");
  return session;
}
