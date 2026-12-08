import "server-only";
import { prisma } from "@/lib/prisma";

/**
 * Central audit trail.
 *
 * Every meaningful event in the system flows through `audit()`:
 *   - auth:        AUTH_LOGIN_SUCCESS / FAILED / BLOCKED / ERROR, AUTH_LOGOUT,
 *                  AUTH_FORBIDDEN (access denied)
 *   - password:    PASSWORD_RESET_REQUESTED / COMPLETED / FAILED
 *   - payments:    PAYMENT_SUBMITTED / DUPLICATE / APPROVED / REJECTED / REVIEW_CONFLICT
 *   - settings:    SETTINGS_UPDATED
 *   - data reads:  RECEIPT_VIEWED / RECEIPT_ACCESS_DENIED
 *   - notify:      NOTIFICATIONS_READ_ALL
 *   - access:      ADMIN_CONSOLE_VIEWED, ADMIN_AUDIT_VIEWED, DASHBOARD_VIEWED
 *   - errors:      ERROR_<ROUTE> (every catch block)
 *
 * Rules:
 *   1. audit() NEVER throws — a logging failure must not break the main flow.
 *   2. Secrets (password/token/secret/pin/otp keys) are redacted from details.
 *   3. For writes that must be atomic with a transaction, use
 *      `prisma.auditLog.create({ data: buildAuditData(...) })` inside it.
 */

export type AuditCategory =
  | "AUTH"
  | "PAYMENT"
  | "SETTINGS"
  | "NOTIFICATION"
  | "DATA"
  | "SECURITY"
  | "ERROR"
  | "ACCESS"
  | "GENERAL";

export type AuditResult = "SUCCESS" | "FAILURE";

export type AuditActor = {
  id?: string | null;
  email?: string | null;
  role?: string | null;
} | null;

export type AuditInput = {
  /** Canonical event name, SCREAMING_SNAKE (see list above). */
  action: string;
  category?: AuditCategory;
  result?: AuditResult;
  actor?: AuditActor;
  /** The object affected: User | Payment | Notification | Setting | Receipt | ... */
  entity?: string;
  entityId?: string;
  paymentId?: string;
  /** Extra context (object is JSON-serialized; secrets redacted). */
  details?: Record<string, unknown> | string;
  /** Used for IP + user-agent extraction. */
  request?: Request | null;
};

const SECRET_KEY_RE = /pass|token|secret|pin|otp|cookie|authorization/i;

/** Deep-redact any secret-looking key before persisting. */
function scrub(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(scrub);
  if (value instanceof Date) return value.toISOString();
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value)) {
      out[key] = SECRET_KEY_RE.test(key) ? "[REDACTED]" : scrub(item);
    }
    return out;
  }
  return value;
}

function serializeDetails(details: AuditInput["details"]): string | null {
  if (!details) return null;
  if (typeof details === "string") return details.slice(0, 4000);
  try {
    return JSON.stringify(scrub(details)).slice(0, 4000);
  } catch {
    return null;
  }
}

function clientIp(request?: Request | null): string | null {
  if (!request) return null;
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return request.headers.get("x-real-ip");
}

function userAgent(request?: Request | null): string | null {
  return request?.headers.get("user-agent")?.slice(0, 300) ?? null;
}

/**
 * Build the Prisma create payload. Use this when the audit row must be part
 * of a surrounding `prisma.$transaction([...])`.
 */
export function buildAuditData(input: AuditInput) {
  return {
    action: input.action,
    category: input.category ?? "GENERAL",
    result: input.result ?? "SUCCESS",
    actorId: input.actor?.id ?? null,
    actorEmail: input.actor?.email ?? null,
    actorRole: input.actor?.role ?? null,
    entity: input.entity ?? null,
    entityId: input.entityId ?? null,
    ip: clientIp(input.request),
    userAgent: userAgent(input.request),
    details: serializeDetails(input.details),
    // legacy columns stay in sync for older readers
    adminId: input.actor?.id ?? null,
    paymentId: input.paymentId ?? null,
  };
}

/** Record an audit event. Never throws. */
export async function audit(input: AuditInput): Promise<void> {
  try {
    await prisma.auditLog.create({ data: buildAuditData(input) });
  } catch (error) {
    console.error(`[audit] failed to record ${input.action}:`, error);
  }
}
