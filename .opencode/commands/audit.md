---
description: Audit the audit system — verify complete coverage of tracking across the entire codebase
---

Perform a full audit-coverage review of the Track Leads codebase (working directory = project root).

Goal: prove that **every** meaningful event in the system is recorded in the audit trail (`AuditLog` via `lib/audit.ts`), that the trail is safe (no secrets), and that it is viewable by the admin.

Use `$ARGUMENTS` as an optional filter (e.g. `/audit payments` only deep-checks the payment flows; `/audit fix` means: fix any gaps you find, then build).

## Step 1 — Inventory every server entry point

List and read ALL of:

1. `app/api/**/route.ts` — every exported HTTP method (GET/POST/PUT/PATCH/DELETE)
2. Server pages with side effects or access control: `app/admin/**/page.tsx`, `app/dashboard/page.tsx`, `app/page.tsx`, `app/login/page.tsx`
3. `lib/` modules that mutate data: `lib/settings.ts` (`saveSettings`), any file writing to `uploads/`

## Step 2 — Build the coverage table

For each handler, classify the event class and check it is audited. Emit a Markdown table:

| File | Export | Event class | Audited | action name | Verdict |

Event classes and what they require:

- **AUTH success** → `audit({ action: "AUTH_LOGIN_SUCCESS", actor, entity, request })` + 200
- **AUTH failure** (bad credentials, blocked status, invalid request) → `result: "FAILURE"` with `details.reason`
- **Logout** → `AUTH_LOGOUT`
- **Password reset** → `PASSWORD_RESET_REQUESTED` (with `details.userFound`), `PASSWORD_RESET_COMPLETED`, `PASSWORD_RESET_FAILED`
- **Create** (user, payment, notification) → `*_CREATED` / `*_SUBMITTED` with `entity` + `entityId`
- **Update** (status change, settings, read flags) → `*_UPDATED` / `*_CHANGED` with `details.before/after` where applicable
- **Delete** → `*_DELETED`
- **Permission denied (403)** → `*_ACCESS_DENIED`, `category: "SECURITY"`, `result: "FAILURE"`
- **Conflict (409)** → `*_CONFLICT` or `*_DUPLICATE`, `result: "FAILURE"`
- **Every `catch` block** in a route → an `ERROR_*` action with `category: "ERROR"`, `result: "FAILURE"`, `details.error`
- **Sensitive reads** → `RECEIPT_VIEWED` for `/api/files/[id]`
- **Protected page access** → `ADMIN_CONSOLE_VIEWED`, `ADMIN_AUDIT_VIEWED`, `DASHBOARD_VIEWED` (`category: "ACCESS"`)

Rules that must hold for EVERY audited call:

1. Uses `await audit(...)` from `@/lib/audit` (or `buildAuditData` **inside** a `prisma.$transaction` array — never `audit()` inside a transaction array, it is not transactional)
2. `request: req` passed so IP + user-agent are captured
3. Success events default `result: "SUCCESS"`; failure events set `result: "FAILURE"` explicitly
4. **No secret ever persisted**: no `password`, `token`, `passwordHash`, cookie, or `Authorization` value in `details` (helper redacts keys matching `pass|token|secret|pin|otp|cookie|authorization` — verify no route bypasses it by passing a pre-serialized string containing secrets)
5. `audit()` is never wrapped in a way that can throw into the main flow

## Step 3 — Verify infrastructure

- `prisma/schema.prisma`: `AuditLog` has `action, category, result, actorId, actorEmail, actorRole, entity, entityId, ip, userAgent, details, createdAt` + indexes on `createdAt`, `action`, `actorId`, `category`, `entity/entityId`
- `lib/audit.ts`: exists, exports `audit` + `buildAuditData`, has the scrubber, catches its own errors
- Viewer: `app/admin/audit/page.tsx` exists, calls `requireAdmin()`, filters by category/result/q, paginates; `AuditTrail` link present in the Admin console header
- i18n: every `t("admin.audit.*")` key used by the components exists in **both** `messages/en.json` and `messages/ar.json` (grep for `admin.audit.` in components, check both dictionaries)
- `adminId`/`paymentId` legacy columns stay populated (`buildAuditData` keeps them in sync)

## Step 4 — Runtime spot-check (optional but recommended)

Only if a dev server is available or can be started:

```powershell
$env:Path = [Environment]::GetEnvironmentVariable("Path","Machine") + ";" + [Environment]::GetEnvironmentVariable("Path","User")
node scripts\audit-tail.js 20
```

Confirm rows exist for: `AUTH_LOGIN_SUCCESS`, and after exercising a failure (bad password), a `AUTH_LOGIN_FAILED` with `result: FAILURE`. Do **not** push to production or create permanent test data for this check; clean up any test rows afterwards (`node scripts\cleanup-test-data.js` only removes journey data — audit rows from deliberate test events should be deleted with a targeted script if created).

## Step 5 — Report

1. Coverage table (from Step 2)
2. **GAPS**: any handler/event class not audited → if `$ARGUMENTS` contains `fix`, add the missing `audit()` calls, then run `npm run build` to verify, otherwise just report them
3. **SAFETY**: any place a secret could leak into the trail
4. **VERDICT**: `AUDIT SYSTEM: COMPLETE` or `AUDIT SYSTEM: N GAPS` with the list

Do not push to GitHub unless the user asks (use `/push` for that).
