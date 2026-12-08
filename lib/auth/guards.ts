import "server-only";
import { redirect } from "next/navigation";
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
