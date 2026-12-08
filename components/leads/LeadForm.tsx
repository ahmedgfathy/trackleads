"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type ChangeEvent, type FormEvent } from "react";
import { useTranslation } from "@/lib/i18n/provider";
import type { DropdownValue } from "@/lib/leads";

export type LeadInitial = {
  id: string;
  name: string;
  phone: string;
  email: string;
  company: string;
  source: string;
  status: string;
  value: string;
  notes: string;
  ownerId: string;
};

const EMPTY: LeadInitial = {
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

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Full-page lead create/edit form (no popups — per product decision).
 * Used by /leads/new and /leads/[id]/edit.
 */
export function LeadForm({
  mode,
  initial,
  statuses,
  sources,
  assignable,
  canAssign,
}: {
  mode: "create" | "edit";
  initial?: LeadInitial;
  statuses: DropdownValue[];
  sources: DropdownValue[];
  assignable: { id: string; name: string; role: string }[];
  canAssign: boolean;
}) {
  const { t, locale } = useTranslation();
  const router = useRouter();

  const [form, setForm] = useState<LeadInitial>(initial ?? EMPTY);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const label = (v: DropdownValue) => (locale === "ar" ? v.labelAr : v.labelEn);
  // Keep retired values selectable on edit so old leads stay editable.
  const statusOptions = statuses.some((s) => s.key === form.status)
    ? statuses
    : [...statuses, { key: form.status, labelEn: form.status, labelAr: form.status, sortOrder: 999, active: true, system: false }];
  const sourceOptions = sources.some((s) => s.key === form.source)
    ? sources
    : [...sources, { key: form.source, labelEn: form.source, labelAr: form.source, sortOrder: 999, active: true, system: false }];

  function field(e: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) {
    setForm((f) => ({ ...f, [e.target.name]: e.target.value }));
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError(null);

    if (!form.name.trim() || !form.phone.trim()) {
      setError("leads.errRequired");
      return;
    }
    if (form.email.trim() && !EMAIL_RE.test(form.email.trim())) {
      setError("leads.errEmail");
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
        ...(canAssign ? { ownerId: form.ownerId || null } : {}),
      };
      const res = await fetch(mode === "create" ? "/api/leads" : `/api/leads/${form.id}`, {
        method: mode === "create" ? "POST" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(
          data.error === "invalidEmail"
            ? "leads.errEmail"
            : data.error === "invalidEnum"
              ? "leads.errDropdown"
              : data.error === "badOwner" || data.error === "forbidden"
                ? "leads.errOwner"
                : data.error === "invalid"
                  ? "leads.errRequired"
                  : "leads.errGeneric",
        );
        return;
      }
      router.push("/leads");
      router.refresh();
    } catch {
      setError("leads.errGeneric");
    } finally {
      setBusy(false);
    }
  }

  const inputClass =
    "w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-navy outline-none transition placeholder:text-slate-400 focus:border-electric focus:ring-2 focus:ring-electric/20";

  return (
    <div className="bg-light-bg">
      <main className="mx-auto max-w-3xl px-6 py-8">
        <Link
          href="/leads"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 transition hover:text-brand-blue"
        >
          ← {t("leads.backToList")}
        </Link>

        <h1 className="mt-3 text-2xl font-bold text-navy">
          {mode === "create" ? t("leads.newLead") : t("leads.editLead")}
        </h1>
        <p className="mt-1 text-sm text-slate-500">{t("leads.formSubtitle")}</p>

        <form
          onSubmit={submit}
          className="mt-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-[0_16px_50px_rgba(16,29,53,0.06)] sm:p-7"
        >
          <div className="grid gap-4 sm:grid-cols-2">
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
              <input
                name="phone"
                value={form.phone}
                onChange={field}
                required
                dir="ltr"
                className={inputClass}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500">
                {t("leads.email")}
              </label>
              <input
                name="email"
                type="email"
                value={form.email}
                onChange={field}
                dir="ltr"
                className={inputClass}
              />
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
              <input
                name="value"
                type="number"
                min="0"
                step="0.01"
                value={form.value}
                onChange={field}
                dir="ltr"
                className={inputClass}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500">
                {t("leads.source")}
              </label>
              <select name="source" value={form.source} onChange={field} className={inputClass}>
                {sourceOptions.map((s) => (
                  <option key={s.key} value={s.key}>
                    {label(s)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500">
                {t("leads.status")}
              </label>
              <select name="status" value={form.status} onChange={field} className={inputClass}>
                {statusOptions.map((s) => (
                  <option key={s.key} value={s.key}>
                    {label(s)}
                  </option>
                ))}
              </select>
            </div>

            {canAssign && (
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
              <textarea
                name="notes"
                rows={4}
                value={form.notes}
                onChange={field}
                placeholder={t("leads.notesPlaceholder")}
                className={`${inputClass} resize-none`}
              />
            </div>
          </div>

          {error && (
            <p className="mt-4 rounded-lg border border-red-100 bg-red-50 px-3 py-2 text-xs text-red-600">
              {t(error)}
            </p>
          )}

          <div className="mt-6 flex gap-3">
            <button
              type="submit"
              disabled={busy}
              className="flex-1 rounded-lg bg-electric px-4 py-3 text-sm font-semibold text-white shadow-[0_10px_24px_rgba(69,165,255,0.35)] transition hover:bg-brand-blue disabled:opacity-60 sm:flex-none sm:px-8"
            >
              {busy
                ? t("leads.saving")
                : mode === "create"
                  ? t("leads.createLead")
                  : t("leads.save")}
            </button>
            <button
              type="button"
              onClick={() => router.push("/leads")}
              disabled={busy}
              className="rounded-lg border border-slate-200 bg-white px-6 py-3 text-sm font-semibold text-slate-600 transition hover:border-electric disabled:opacity-60"
            >
              {t("leads.cancel")}
            </button>
          </div>
        </form>
      </main>
    </div>
  );
}
