"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type ChangeEvent, type FormEvent } from "react";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { Logo } from "@/components/Logo";
import { useTranslation } from "@/lib/i18n/provider";
import { LEAD_SOURCES, LEAD_STATUSES } from "@/lib/leads";

export type LeadDto = {
  id: string;
  name: string;
  email: string | null;
  phone: string;
  company: string | null;
  source: string;
  status: string;
  value: number | null;
  notes: string | null;
  ownerId: string | null;
  ownerName: string | null;
  createdAt: string;
  updatedAt: string;
  canEdit: boolean;
  canDelete: boolean;
};

type Assignable = { id: string; name: string; role: string };

const STATUS_STYLES: Record<string, string> = {
  NEW: "bg-blue-50 text-blue-600",
  CONTACTED: "bg-sky-50 text-sky-600",
  QUALIFIED: "bg-violet-50 text-violet-600",
  PROPOSAL: "bg-amber-50 text-amber-600",
  WON: "bg-emerald-50 text-emerald-600",
  LOST: "bg-red-50 text-red-600",
};

const EMPTY_FORM = {
  id: "",
  name: "",
  phone: "",
  email: "",
  company: "",
  source: "manual",
  status: "NEW",
  value: "",
  notes: "",
  ownerId: "",
};

export function LeadsWorkspace({
  session,
  leads,
  counts,
  assignable,
  viewAll,
  isAdmin,
  filters,
}: {
  session: { id: string; name: string; role: string };
  leads: LeadDto[];
  counts: Record<string, number>;
  assignable: Assignable[];
  viewAll: boolean;
  isAdmin: boolean;
  filters: { status: string; q: string; scope: string };
}) {
  const { t, locale } = useTranslation();
  const router = useRouter();

  const [search, setSearch] = useState(filters.q);
  const [modal, setModal] = useState<"create" | "edit" | "delete" | null>(null);
  const [active, setActive] = useState<LeadDto | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [flash, setFlash] = useState<string | null>(null);

  const canEditAny = viewAll; // manager/admin — proxies leads.update.any
  const fmtDate = (iso: string) =>
    new Date(iso).toLocaleDateString(locale === "ar" ? "ar-EG" : "en-GB");

  function showFlash(key: string) {
    setFlash(key);
    window.setTimeout(() => setFlash(null), 3500);
  }

  function buildHref(overrides: Partial<{ status: string; q: string; scope: string }>) {
    const next = { status: filters.status, q: filters.q, scope: filters.scope, ...overrides };
    const params = new URLSearchParams();
    if (next.status !== "ALL") params.set("status", next.status);
    if (next.q) params.set("q", next.q);
    if (!viewAll || next.scope === "mine") params.set("scope", "mine");
    const qs = params.toString();
    return `/leads${qs ? `?${qs}` : ""}`;
  }

  function openCreate() {
    setForm({
      ...EMPTY_FORM,
      ownerId: canEditAny ? "" : session.id,
    });
    setActive(null);
    setError(null);
    setModal("create");
  }

  function openEdit(lead: LeadDto) {
    setForm({
      id: lead.id,
      name: lead.name,
      phone: lead.phone,
      email: lead.email ?? "",
      company: lead.company ?? "",
      source: lead.source,
      status: lead.status,
      value: lead.value != null ? String(lead.value) : "",
      notes: lead.notes ?? "",
      ownerId: lead.ownerId ?? "",
    });
    setActive(lead);
    setError(null);
    setModal("edit");
  }

  function openDelete(lead: LeadDto) {
    setActive(lead);
    setError(null);
    setModal("delete");
  }

  function field(
    e: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>,
  ) {
    setForm((f) => ({ ...f, [e.target.name]: e.target.value }));
  }

  async function submitForm(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (!form.name.trim() || !form.phone.trim()) {
      setError("leads.errRequired");
      return;
    }
    setBusy(true);
    try {
      const payload = {
        name: form.name.trim(),
        phone: form.phone.trim(),
        email: form.email.trim(),
        company: form.company.trim(),
        source: form.source,
        status: form.status,
        value: form.value === "" ? null : Number(form.value),
        notes: form.notes,
        ...(canEditAny ? { ownerId: form.ownerId || null } : {}),
      };
      const res = await fetch(modal === "create" ? "/api/leads" : `/api/leads/${form.id}`, {
        method: modal === "create" ? "POST" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(
          data.error === "invalidEmail"
            ? "leads.errEmail"
            : data.error === "invalid"
              ? "leads.errRequired"
              : "leads.errGeneric",
        );
        return;
      }
      setModal(null);
      router.refresh();
      showFlash(modal === "create" ? "leads.created" : "leads.updatedFlash");
    } catch {
      setError("leads.errGeneric");
    } finally {
      setBusy(false);
    }
  }

  async function confirmDelete() {
    if (!active) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/leads/${active.id}`, { method: "DELETE" });
      if (!res.ok) {
        setError("leads.errGeneric");
        return;
      }
      setModal(null);
      setActive(null);
      router.refresh();
      showFlash("leads.deleted");
    } catch {
      setError("leads.errGeneric");
    } finally {
      setBusy(false);
    }
  }

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  const inputClass =
    "w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-navy outline-none transition placeholder:text-slate-400 focus:border-electric focus:ring-2 focus:ring-electric/20";

  const statusChips: Array<{ key: string; label: string }> = [
    { key: "ALL", label: t("leads.allStatuses") },
    ...LEAD_STATUSES.map((s) => ({ key: s, label: t(`leads.statuses.${s}`) })),
  ];

  return (
    <div className="min-h-screen bg-light-bg">
      {/* Header */}
      <header className="border-b border-slate-200/70 bg-white/80 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-6 py-3">
          <div className="flex items-center gap-3">
            <Link href="/dashboard">
              <Logo variant="icon" className="h-9 w-9" />
            </Link>
            <div>
              <p className="text-sm font-bold text-navy">{t("leads.title")}</p>
              <p className="text-[11px] text-slate-400">
                {t("dashboard.welcome").replace("{name}", session.name)} · {session.role}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <LanguageSwitcher tone="light" />
            <Link
              href="/dashboard"
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-600 transition hover:border-electric hover:text-brand-blue"
            >
              {t("dashboard.subtitle")}
            </Link>
            {isAdmin && (
              <Link
                href="/admin"
                className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-600 transition hover:border-electric hover:text-brand-blue"
              >
                {t("admin.title")}
              </Link>
            )}
            <button
              onClick={logout}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-600 transition hover:border-electric hover:text-brand-blue"
            >
              {t("dashboard.logout")}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-8">
        {/* Flash */}
        {flash && (
          <div className="mb-4 rounded-lg border border-emerald-100 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
            {t(flash)}
          </div>
        )}

        {/* Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {statusChips.map((chip) => (
              <Link
                key={chip.key}
                href={buildHref({ status: chip.key })}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  filters.status === chip.key
                    ? "bg-electric text-white"
                    : "border border-slate-200 bg-white text-slate-500 hover:border-electric"
                }`}
              >
                {chip.label}
                <span className="ms-1.5 text-[10px] opacity-70">
                  {counts[chip.key] ?? 0}
                </span>
              </Link>
            ))}
          </div>

          <div className="flex items-center gap-2">
            {viewAll && (
              <div className="flex rounded-full border border-slate-200 bg-white p-0.5">
                <Link
                  href={buildHref({ scope: "all" })}
                  className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                    filters.scope === "all" ? "bg-navy text-white" : "text-slate-500"
                  }`}
                >
                  {t("leads.scopeAll")}
                </Link>
                <Link
                  href={buildHref({ scope: "mine" })}
                  className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                    filters.scope === "mine" ? "bg-navy text-white" : "text-slate-500"
                  }`}
                >
                  {t("leads.scopeMine")}
                </Link>
              </div>
            )}
            <button
              onClick={openCreate}
              className="rounded-lg bg-electric px-4 py-2.5 text-xs font-semibold text-white shadow-[0_10px_24px_rgba(69,165,255,0.35)] transition hover:bg-brand-blue"
            >
              + {t("leads.newLead")}
            </button>
          </div>
        </div>

        {/* Search */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            router.push(buildHref({ q: search.trim() }));
          }}
          className="mt-4 flex gap-2"
        >
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("leads.searchPlaceholder")}
            className="w-full max-w-sm rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm text-navy outline-none transition placeholder:text-slate-400 focus:border-electric focus:ring-2 focus:ring-electric/20"
          />
          <button
            type="submit"
            className="rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-600 transition hover:border-electric hover:text-brand-blue"
          >
            {t("leads.search")}
          </button>
        </form>

        {/* Table */}
        <div className="mt-5 overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="w-full min-w-[860px] text-sm">
            <thead>
              <tr className="border-b border-slate-100 bg-light-bg text-xs font-semibold uppercase tracking-wide text-slate-400">
                <th className="px-4 py-3 text-start">{t("leads.name")}</th>
                <th className="px-4 py-3 text-start">{t("leads.phone")}</th>
                <th className="px-4 py-3 text-start">{t("leads.source")}</th>
                <th className="px-4 py-3 text-start">{t("leads.status")}</th>
                <th className="px-4 py-3 text-start">{t("leads.value")}</th>
                <th className="px-4 py-3 text-start">{t("leads.owner")}</th>
                <th className="px-4 py-3 text-start">{t("leads.updated")}</th>
                <th className="px-4 py-3 text-end">{t("leads.actions")}</th>
              </tr>
            </thead>
            <tbody>
              {leads.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-4 py-14 text-center text-slate-400">
                    {filters.q || filters.status !== "ALL"
                      ? t("leads.emptyFiltered")
                      : t("leads.empty")}
                  </td>
                </tr>
              )}
              {leads.map((lead) => (
                <tr key={lead.id} className="border-b border-slate-50 last:border-0 hover:bg-light-bg/60">
                  <td className="px-4 py-3">
                    <p className="font-semibold text-navy">{lead.name}</p>
                    <p className="text-xs text-slate-400">
                      {lead.company || lead.email || "—"}
                    </p>
                  </td>
                  <td dir="ltr" className="px-4 py-3 text-xs font-medium text-navy">
                    {lead.phone || "—"}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-500">
                    {t(`leads.sources.${lead.source}`)}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${
                        STATUS_STYLES[lead.status] ?? "bg-slate-100 text-slate-500"
                      }`}
                    >
                      {t(`leads.statuses.${lead.status}`)}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs font-semibold text-navy">
                    {lead.value != null ? lead.value.toLocaleString() : "—"}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-500">
                    {lead.ownerName ?? (
                      <span className="text-slate-300">{t("leads.unassigned")}</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-500">
                    {fmtDate(lead.updatedAt)}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-2">
                      {lead.canEdit && (
                        <button
                          onClick={() => openEdit(lead)}
                          className="rounded-lg border border-slate-200 px-3 py-1.5 text-[11px] font-semibold text-slate-600 transition hover:border-electric hover:text-brand-blue"
                        >
                          {t("leads.edit")}
                        </button>
                      )}
                      {lead.canDelete && (
                        <button
                          onClick={() => openDelete(lead)}
                          className="rounded-lg border border-red-100 px-3 py-1.5 text-[11px] font-semibold text-red-500 transition hover:bg-red-50"
                        >
                          {t("leads.delete")}
                        </button>
                      )}
                      {!lead.canEdit && !lead.canDelete && (
                        <span className="text-[11px] text-slate-300">—</span>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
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
                {modal === "create" ? t("leads.newLead") : t("leads.editLead")}
              </h3>
              <button
                type="button"
                onClick={() => setModal(null)}
                aria-label="Close"
                className="text-slate-400 transition hover:text-navy"
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                  <path d="M18 6L6 18M6 6l12 12" />
                </svg>
              </button>
            </div>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-slate-500">
                  {t("leads.name")} *
                </label>
                <input name="name" value={form.name} onChange={field} required className={inputClass} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-500">
                  {t("leads.phone")} *
                </label>
                <input name="phone" value={form.phone} onChange={field} required dir="ltr" className={inputClass} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-500">
                  {t("leads.email")}
                </label>
                <input name="email" type="email" value={form.email} onChange={field} dir="ltr" className={inputClass} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-500">
                  {t("leads.company")}
                </label>
                <input name="company" value={form.company} onChange={field} className={inputClass} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-500">
                  {t("leads.value")}
                </label>
                <input name="value" type="number" min="0" step="0.01" value={form.value} onChange={field} dir="ltr" className={inputClass} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-500">
                  {t("leads.source")}
                </label>
                <select name="source" value={form.source} onChange={field} className={inputClass}>
                  {LEAD_SOURCES.map((s) => (
                    <option key={s} value={s}>
                      {t(`leads.sources.${s}`)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-500">
                  {t("leads.status")}
                </label>
                <select name="status" value={form.status} onChange={field} className={inputClass}>
                  {LEAD_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {t(`leads.statuses.${s}`)}
                    </option>
                  ))}
                </select>
              </div>
              {canEditAny && (
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-medium text-slate-500">
                    {t("leads.owner")}
                  </label>
                  <select name="ownerId" value={form.ownerId} onChange={field} className={inputClass}>
                    <option value="">{t("leads.unassigned")}</option>
                    {assignable.map((user) => (
                      <option key={user.id} value={user.id}>
                        {user.name} ({user.role})
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-slate-500">
                  {t("leads.notes")}
                </label>
                <textarea name="notes" rows={3} value={form.notes} onChange={field} placeholder={t("leads.notesPlaceholder")} className={`${inputClass} resize-none`} />
              </div>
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
                {busy ? t("leads.saving") : modal === "create" ? t("leads.createLead") : t("leads.save")}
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
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
          >
            <h3 className="text-lg font-bold text-navy">{t("leads.deleteTitle")}</h3>
            <p className="mt-2 text-sm text-slate-500">
              {t("leads.deleteConfirm").replace("{name}", active.name)}
            </p>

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
