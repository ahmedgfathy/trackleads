/**
 * Role-Based Access Control.
 *
 * Roles:   USER (agent)  →  MANAGER  →  ADMIN
 * Grants:  explicit permission → roles matrix below.
 *
 * Row-level rules (lead ownership) live next to the grants:
 *   - owner/creator of a lead  → needs `<entity>.<action>.own`
 *   - anyone else's lead       → needs `<entity>.<action>.any`
 */
export type Role = "USER" | "MANAGER" | "ADMIN";

export type Permission =
  // leads
  | "leads.view.own"
  | "leads.view.all"
  | "leads.create"
  | "leads.update.own"
  | "leads.delete.own"
  | "leads.update.any"
  | "leads.delete.any"
  | "leads.transfer.any" // bulk-move leads between users
  // dropdown master data (status / source lists)
  | "dropdowns.view"
  | "dropdowns.manage" // add / edit / merge / delete values
  // users (admin console)
  | "users.view"
  | "users.create"
  | "users.update"
  | "users.delete"
  // payment verification & platform config
  | "payments.review"
  | "settings.update"
  | "audit.view";

const GRANTS: Record<Permission, Role[]> = {
  "leads.view.own": ["USER", "MANAGER", "ADMIN"],
  "leads.view.all": ["MANAGER", "ADMIN"],
  "leads.create": ["USER", "MANAGER", "ADMIN"],
  "leads.update.own": ["USER", "MANAGER", "ADMIN"],
  "leads.delete.own": ["USER", "MANAGER", "ADMIN"],
  "leads.update.any": ["MANAGER", "ADMIN"],
  "leads.delete.any": ["MANAGER", "ADMIN"],
  "leads.transfer.any": ["MANAGER", "ADMIN"],
  "dropdowns.view": ["USER", "MANAGER", "ADMIN"],
  "dropdowns.manage": ["ADMIN"],
  "users.view": ["ADMIN"],
  "users.create": ["ADMIN"],
  "users.update": ["ADMIN"],
  "users.delete": ["ADMIN"],
  "payments.review": ["ADMIN"],
  "settings.update": ["ADMIN"],
  "audit.view": ["ADMIN"],
};

/**
 * Permissions an ADMIN can additionally hand to an individual user on top of
 * their role (stored in UserPermission). Everything else is role-only.
 */
export const GRANTABLE: Permission[] = ["dropdowns.manage", "leads.transfer.any"];

/** Does this role hold this permission? Unknown roles hold nothing. */
export function can(role: string | null | undefined, permission: Permission): boolean {
  return (GRANTS[permission] ?? []).includes((role ?? "") as Role);
}

/** Valid role values for user management. */
export const ROLES: Role[] = ["USER", "MANAGER", "ADMIN"];

/** Does the session own this record (direct ownership or creation)? */
export function owns(
  session: { sub: string },
  record: { ownerId?: string | null; createdById?: string | null },
): boolean {
  return record.ownerId === session.sub || record.createdById === session.sub;
}
