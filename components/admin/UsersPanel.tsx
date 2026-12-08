"use client";

import { useRouter } from "next/navigation";
import { useState, type ChangeEvent, type FormEvent } from "react";
import { useTranslation } from "@/lib/i18n/provider";
import { GRANTABLE, ROLES } from "@/lib/auth/rbac";

export type UserDto = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  role: string;
  status: string;
  createdAt: string;
  paymentCount: number;
  leadCount: number;
};

const ROLE_STYLES: Record<string, string> = {
  ADMIN: "bg-navy text-white",
  MANAGER: "bg-violet-50 text-violet-600",
  USER: "bg-sky-50 text-sky-600",
};

const STATUS_STYLES: Record<string, string> = {
  ACTIVE: "bg-emerald-50 text-emerald-600",
  PENDING: "bg-amber-50 text-amber-600",
  REJECTED: "bg-red-50 text-red-600",
  SUSPENDED: "bg-slate-100 text-slate-500",
};

const STATUSES = ["ACTIVE", "PENDING", "REJECTED", "SUSPENDED"];

const EMPTY_FORM = {
  id: "",
  name: "",
  email: "",
  phone: "",
  password: "",
  role: "USER",
  status: "ACTIVE",
  permissions: [] as string[],
};

export function UsersPanel({
  currentUserId,
  users,
  permissions,
}: {
  currentUserId: string;
  users: UserDto[];
  /** userId → individual permission grants held on top of the role. */
  permissions: Record<string, string[]>;
}) {
  const { t, locale } = useTranslation();
  const router = useRouter();

  const [modal, setModal] = useState<"create" | "edit" | "delete" | null>(null);
  const [active, setActive] = useState<UserDto | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [flash, setFlash] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [transferTo, setTransferTo] = useState("");

  const fmtDate = (iso: string) =>
    new Date(iso).toLocaleDateString(locale === "ar" ? "ar-EG" : "en-GB");

  function showFlash(key: string) {
    setFlash(key);
    window.setTimeout(() => setFlash(null), 3500);
  }

  function openCreate() {
    setForm(EMPTY_FORM);
    setActive(null);
    setError(null);
    setModal("create");
  }

  function openEdit(user: UserDto) {
    setForm({
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone ?? "",
      password: "",
      role: user.role,
      status: user.status,
      permissions: permissions[user.id] ?? [],
    });
    setActive(user);
    setError(null);
    setModal("edit");
  }

  function openDelete(user: UserDto) {
    setActive(user);
    setError(null);
    setTransferTo("");
    setModal("delete");
  }

  function field(e: ChangeEvent<HTMLInputElement | HTMLSelectElement>) {
    setForm((f) => ({ ...f, [e.target.name]: e.target.value }));
  }

  const ERROR_KEYS: Record<string, string> = {
    emailTaken: "users.errEmailTaken",
    invalidEmail: "users.errEmail",
    invalid: "users.errRequired",
    invalidRole: "users.errRole",
    invalidStatus: "users.errStatus",
    selfRole: "users.errSelfRole",
    selfDelete: "users.errSelfDelete",
    lastAdmin: "users.errLastAdmin",
    notFound: "users.errGeneric",
  };

  async function submitForm(event: FormEvent) {
    event.preventDefault();
    setError(null);

    const isCreate = modal === "create";
    if (!form.name.trim() || !form.email.trim() || (isCreate && form.password.length < 8)) {
      setError("users.errRequired");
      return;
    }

    setBusy(true);
    try {
      const payload: Record<string, unknown> = {
        name: form.name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        role: form.role,
        status: form.status,
        ...(form.password ? { password: form.password } : {}),
        ...(isCreate ? { password: form.password } : {}),
        ...(!isCreate ? { permissions: form.permissions } : {}),
      };
      const res = await fetch(isCreate ? "/api/admin/users" : `/api/admin/users/${form.id}`, {
        method: isCreate ? "POST" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(ERROR_KEYS[data.error] ?? "users.errGeneric");
        return;
      }
      setModal(null);
      router.refresh();
      showFlash(isCreate ? "users.created" : "users.updated");
    } catch {
      setError("users.errGeneric");
    } finally {
      setBusy(false);
    }
  }

  async function confirmDelete() {
    if (!active) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/users/${active.id}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(transferTo ? { transferTo } : {}),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(ERROR_KEYS[data.error] ?? "users.errGeneric");
        return;
      }
      setModal(null);
      setActive(null);
      router.refresh();
      showFlash("users.deleted");
    } catch {
      setError("users.errGeneric");
    } finally {
      setBusy(false);
    }
  }

  const inputClass =
    "w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-navy outline-none transition placeholder:text-slate-400 focus:border-electric focus:ring-2 focus:ring-electric/20";

  return (
    <div className="bg-light-bg">
      <main className="mx-auto max-w-6xl px-6 py-8">
        {flash && (
          <div className="mb-4 rounded-lg border border-emerald-100 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
            {t(flash)}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-navy">{t("users.title")}</h1>
            <p className="mt-1 text-sm text-slate-500">{t("users.subtitle")}</p>
          </div>
          <button
            onClick={openCreate}
            className="rounded-lg bg-electric px-4 py-2.5 text-xs font-semibold text-white shadow-[0_10px_24px_rgba(69,165,255,0.35)] transition hover:bg-brand-blue"
          >
            + {t("users.newUser")}
          </button>
        </div>

        {/* Search — matches any value (name, email, phone…) */}
        <input
          value={search}
          onChange={(e: ChangeEvent<HTMLInputElement>) => setSearch(e.target.value)}
          placeholder={t("users.searchPlaceholder")}
          className="mt-4 w-full max-w-sm rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm text-navy outline-none transition placeholder:text-slate-400 focus:border-electric focus:ring-2 focus:ring-electric/20"
        />

        <div className="mt-4 overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="w-full min-w-[800px] text-sm">
            <thead>
              <tr className="border-b border-slate-100 bg-light-bg text-xs font-semibold uppercase tracking-wide text-slate-400">
                <th className="px-4 py-3 text-start">{t("users.name")}</th>
                <th className="px-4 py-3 text-start">{t("users.email")}</th>
                <th className="px-4 py-3 text-start">{t("users.role")}</th>
                <th className="px-4 py-3 text-start">{t("users.status")}</th>
                <th className="px-4 py-3 text-start">{t("users.leads")}</th>
                <th className="px-4 py-3 text-start">{t("users.payments")}</th>
                <th className="px-4 py-3 text-start">{t("users.joined")}</th>
                <th className="px-4 py-3 text-end">{t("leads.actions")}</th>
              </tr>
            </thead>
            <tbody>
              {(() => {
                const needle = search.trim().toLowerCase();
                const filtered = needle
                  ? users.filter((u) =>
                      [u.name, u.email, u.phone ?? "", u.role, u.status]
                        .join(" ")
                        .toLowerCase()
                        .includes(needle),
                    )
                  : users;
                if (filtered.length === 0) {
                  return (
                    <tr>
                      <td colSpan={8} className="px-4 py-12 text-center text-slate-400">
                        {needle ? t("leads.emptyFiltered") : t("users.empty")}
                      </td>
                    </tr>
                  );
                }
                return filtered.map((user) => {
                const isSelf = user.id === currentUserId;
                return (
                  <tr key={user.id} className="border-b border-slate-50 last:border-0 hover:bg-light-bg/60">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-navy">
                        {user.name}
                        {isSelf && (
                          <span className="ms-2 rounded bg-electric/10 px-1.5 py-0.5 text-[10px] font-bold text-brand-blue">
                            {t("users.you")}
                          </span>
                        )}
                      </p>
                      <p dir="ltr" className="text-xs text-slate-400">{user.phone ?? "—"}</p>
                    </td>
                    <td dir="ltr" className="px-4 py-3 text-xs text-slate-500">{user.email}</td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${ROLE_STYLES[user.role] ?? "bg-slate-100 text-slate-500"}`}>
                        {t(`users.roles.${user.role}`)}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${STATUS_STYLES[user.status] ?? "bg-slate-100 text-slate-500"}`}>
                        {t(`users.statuses.${user.status}`)}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs font-semibold text-navy">{user.leadCount}</td>
                    <td className="px-4 py-3 text-xs font-semibold text-navy">{user.paymentCount}</td>
                    <td className="px-4 py-3 text-xs text-slate-500">{fmtDate(user.createdAt)}</td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-2">
                        <button
                          onClick={() => openEdit(user)}
                          className="rounded-lg border border-slate-200 px-3 py-1.5 text-[11px] font-semibold text-slate-600 transition hover:border-electric hover:text-brand-blue"
                        >
                          {t("leads.edit")}
                        </button>
                        <button
                          onClick={() => openDelete(user)}
                          disabled={isSelf}
                          title={isSelf ? t("users.errSelfDelete") : undefined}
                          className="rounded-lg border border-red-100 px-3 py-1.5 text-[11px] font-semibold text-red-500 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          {t("leads.delete")}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
                });
              })()}
            </tbody>
          </table>
        </div>
      </main>

      {/* Create / Edit modal */}
      {modal && modal !== "delete" && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-navy/60 p-4 backdrop-blur-sm"
          onClick={() => !busy && setModal(null)}
        >
          <form
            onSubmit={submitForm}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-navy">
                {modal === "create" ? t("users.newUser") : t("users.editUser")}
              </h3>
              <button type="button" onClick={() => setModal(null)} aria-label="Close" className="text-slate-400 transition hover:text-navy">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                  <path d="M18 6L6 18M6 6l12 12" />
                </svg>
              </button>
            </div>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-slate-500">{t("users.name")} *</label>
                <input name="name" value={form.name} onChange={field} required className={inputClass} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-500">{t("users.email")} *</label>
                <input name="email" type="email" value={form.email} onChange={field} dir="ltr" required className={inputClass} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-500">{t("users.phone")}</label>
                <input name="phone" value={form.phone} onChange={field} dir="ltr" className={inputClass} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-500">
                  {modal === "create" ? `${t("users.password")} *` : t("users.newPassword")}
                </label>
                <input
                  name="password"
                  type="password"
                  autoComplete="new-password"
                  value={form.password}
                  onChange={field}
                  dir="ltr"
                  required={modal === "create"}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-500">{t("users.role")}</label>
                <select name="role" value={form.role} onChange={field} className={inputClass}>
                  {ROLES.map((role) => (
                    <option key={role} value={role}>
                      {t(`users.roles.${role}`)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-500">{t("users.status")}</label>
                <select name="status" value={form.status} onChange={field} className={inputClass}>
                  {STATUSES.map((status) => (
                    <option key={status} value={status}>
                      {t(`users.statuses.${status}`)}
                    </option>
                  ))}
                </select>
              </div>

              {modal === "edit" && (
                <div className="sm:col-span-2 rounded-xl border border-slate-100 bg-light-bg p-3">
                  <p className="text-xs font-semibold text-slate-500">{t("permissions.title")}</p>
                  <p className="mt-0.5 text-[11px] text-slate-400">{t("permissions.hint")}</p>
                  <div className="mt-2.5 grid gap-2">
                    {GRANTABLE.map((permission) => (
                      <label
                        key={permission}
                        className="flex items-center gap-2 text-xs font-medium text-navy"
                      >
                        <input
                          type="checkbox"
                          checked={form.permissions.includes(permission)}
                          onChange={(e: ChangeEvent<HTMLInputElement>) =>
                            setForm((f) => ({
                              ...f,
                              permissions: e.target.checked
                                ? [...f.permissions, permission]
                                : f.permissions.filter((p) => p !== permission),
                            }))
                          }
                        />
                        {t(`permissions.${permission}`)}
                      </label>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {error && (
              <p className="mt-3 rounded-lg border border-red-100 bg-red-50 px-3 py-2 text-xs text-red-600">
                {t(error)}
              </p>
            )}

            <div className="mt-5 flex gap-3">
              <button
                type="submit"
                disabled={busy}
                className="flex-1 rounded-lg bg-electric px-4 py-3 text-sm font-semibold text-white transition hover:bg-brand-blue disabled:opacity-60"
              >
                {busy ? t("leads.saving") : modal === "create" ? t("users.create") : t("leads.save")}
              </button>
              <button
                type="button"
                onClick={() => setModal(null)}
                disabled={busy}
                className="rounded-lg border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-600 transition hover:border-electric"
              >
                {t("leads.cancel")}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete confirm */}
      {modal === "delete" && active && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-navy/60 p-4 backdrop-blur-sm"
          onClick={() => !busy && setModal(null)}
        >
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <h3 className="text-lg font-bold text-navy">{t("users.deleteTitle")}</h3>
            <p className="mt-2 text-sm text-slate-500">
              {t("users.deleteConfirm").replace("{email}", active.email)}
            </p>

            {active.leadCount > 0 && (
              <div className="mt-4 rounded-xl border border-amber-100 bg-amber-50 p-3">
                <p className="text-xs font-semibold text-amber-700">
                  {t("users.transferLeads").replace("{count}", String(active.leadCount))}
                </p>
                <select
                  value={transferTo}
                  onChange={(e: ChangeEvent<HTMLSelectElement>) => setTransferTo(e.target.value)}
                  className="mt-2 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-navy outline-none transition focus:border-electric"
                >
                  <option value="">{t("users.transferKeep")}</option>
                  {users
                    .filter((u) => u.id !== active.id && u.status === "ACTIVE")
                    .map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name} ({u.leadCount} {t("leads.transfer.leadsCount")})
                      </option>
                    ))}
                </select>
              </div>
            )}

            {error && (
              <p className="mt-3 rounded-lg border border-red-100 bg-red-50 px-3 py-2 text-xs text-red-600">
                {t(error)}
              </p>
            )}

            <div className="mt-5 flex gap-3">
              <button
                onClick={confirmDelete}
                disabled={busy}
                className="flex-1 rounded-lg bg-red-500 px-4 py-3 text-sm font-semibold text-white transition hover:bg-red-600 disabled:opacity-60"
              >
                {busy ? t("leads.saving") : t("leads.delete")}
              </button>
              <button
                onClick={() => setModal(null)}
                disabled={busy}
                className="flex-1 rounded-lg border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-600 transition hover:border-electric"
              >
                {t("leads.cancel")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
