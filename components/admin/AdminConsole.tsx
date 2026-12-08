"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { Logo } from "@/components/Logo";
import { useTranslation } from "@/lib/i18n/provider";
import type { Settings } from "@/lib/settings";

export type PaymentDto = {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  transactionRef: string;
  amount: string;
  status: string;
  adminNotes: string | null;
  reviewedAt: string | null;
  createdAt: string;
};

type Filter = "ALL" | "PENDING" | "UNDER_REVIEW" | "APPROVED" | "REJECTED";

const BADGES: Record<string, string> = {
  PENDING: "bg-amber-50 text-amber-600",
  UNDER_REVIEW: "bg-blue-50 text-blue-600",
  APPROVED: "bg-emerald-50 text-emerald-600",
  REJECTED: "bg-red-50 text-red-600",
};

const FILTERS: Filter[] = ["ALL", "PENDING", "UNDER_REVIEW", "APPROVED", "REJECTED"];

export function AdminConsole({
  adminName,
  settings,
  stats,
  payments,
}: {
  adminName: string;
  settings: Settings;
  stats: { total: number; pending: number; users: number };
  payments: PaymentDto[];
}) {
  const { t, locale } = useTranslation();
  const router = useRouter();

  const [filter, setFilter] = useState<Filter>("ALL");
  const [selected, setSelected] = useState<PaymentDto | null>(null);
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const [dest, setDest] = useState(settings.destination);
  const [amount, setAmount] = useState(settings.amount);
  const [currency, setCurrency] = useState(settings.currency);
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsMessage, setSettingsMessage] = useState<string | null>(null);

  const visible = useMemo(
    () => (filter === "ALL" ? payments : payments.filter((p) => p.status === filter)),
    [payments, filter],
  );

  const fmtDate = (iso: string) =>
    new Date(iso).toLocaleString(locale === "ar" ? "ar-EG" : "en-GB");

  function openDetail(payment: PaymentDto) {
    setSelected(payment);
    setNotes(payment.adminNotes ?? "");
    setMessage(null);
  }

  async function decide(action: "approve" | "reject") {
    if (!selected) return;
    if (action === "reject" && !notes.trim()) {
      setMessage("admin.rejectNoteRequired");
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch(`/api/admin/payments/${selected.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, notes: notes.trim() || undefined }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setMessage(
          data.error === "notesRequired"
            ? "admin.rejectNoteRequired"
            : data.error === "alreadyReviewed"
              ? "paymentStatus." + (selected.status)
              : "common.genericError",
        );
        return;
      }
      setSelected(null);
      router.refresh();
    } catch {
      setMessage("common.genericError");
    } finally {
      setBusy(false);
    }
  }

  async function saveSettings() {
    setSavingSettings(true);
    setSettingsMessage(null);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ destination: dest, amount, currency }),
      });
      setSettingsMessage(res.ok ? "admin.saved" : "common.genericError");
    } catch {
      setSettingsMessage("common.genericError");
    } finally {
      setSavingSettings(false);
    }
  }

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  const statCards = [
    { label: t("admin.statsPayments"), value: stats.total },
    { label: t("admin.statsPending"), value: stats.pending },
    { label: t("admin.statsActive"), value: stats.users },
  ];

  const inputClass =
    "w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-navy outline-none transition focus:border-electric focus:ring-2 focus:ring-electric/20";

  return (
    <div className="min-h-screen bg-light-bg">
      {/* Top bar */}
      <header className="border-b border-slate-200/70 bg-white/80 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-6 py-3">
          <div className="flex items-center gap-3">
            <Logo variant="icon" className="h-9 w-9" />
            <div>
              <p className="text-sm font-bold text-navy">{t("admin.title")}</p>
              <p className="text-[11px] text-slate-400">{adminName}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <LanguageSwitcher tone="light" />
            <Link
              href="/admin/audit"
              className="rounded-lg bg-navy px-4 py-2 text-xs font-semibold text-white transition hover:bg-brand-blue"
            >
              {t("admin.audit.title")}
            </Link>
            <Link
              href="/admin/users"
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-600 transition hover:border-electric hover:text-brand-blue"
            >
              {t("users.title")}
            </Link>
            <Link
              href="/leads"
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-600 transition hover:border-electric hover:text-brand-blue"
            >
              {t("leads.title")}
            </Link>
            <Link
              href="/dashboard"
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-600 transition hover:border-electric hover:text-brand-blue"
            >
              {t("dashboard.adminPanel")}
            </Link>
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
        <h1 className="text-2xl font-bold text-navy">{t("admin.title")}</h1>
        <p className="mt-1 text-sm text-slate-500">{t("admin.subtitle")}</p>

        {/* Stats */}
        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          {statCards.map((card) => (
            <div key={card.label} className="rounded-xl border border-slate-200 bg-white p-5">
              <p className="text-xs font-medium text-slate-400">{card.label}</p>
              <p className="mt-1 text-3xl font-bold text-navy">{card.value}</p>
            </div>
          ))}
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-3">
          {/* Payments list */}
          <section className="lg:col-span-2">
            {/* Filters */}
            <div className="flex flex-wrap gap-2">
              {FILTERS.map((f) => (
                <button
                  key={f}
                  onClick={() => setFilter(f)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                    filter === f
                      ? "bg-electric text-white"
                      : "border border-slate-200 bg-white text-slate-500 hover:border-electric"
                  }`}
                >
                  {f === "ALL" ? t("admin.all") : t(`paymentStatus.${f}`)}
                </button>
              ))}
            </div>

            <div className="mt-4 overflow-hidden rounded-xl border border-slate-200 bg-white">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-100 bg-light-bg text-start text-xs font-semibold uppercase tracking-wide text-slate-400">
                    <th className="px-4 py-3 text-start">{t("admin.customer")}</th>
                    <th className="px-4 py-3 text-start">{t("admin.transaction")}</th>
                    <th className="px-4 py-3 text-start">{t("admin.submitted")}</th>
                    <th className="px-4 py-3 text-start">{t("admin.receipt")}</th>
                  </tr>
                </thead>
                <tbody>
                  {visible.length === 0 && (
                    <tr>
                      <td colSpan={4} className="px-4 py-10 text-center text-slate-400">
                        {t("admin.empty")}
                      </td>
                    </tr>
                  )}
                  {visible.map((p) => (
                    <tr
                      key={p.id}
                      onClick={() => openDetail(p)}
                      className="cursor-pointer border-b border-slate-50 transition last:border-0 hover:bg-light-bg"
                    >
                      <td className="px-4 py-3">
                        <p className="font-semibold text-navy">{p.fullName}</p>
                        <p dir="ltr" className="text-xs text-slate-400">{p.email}</p>
                      </td>
                      <td className="px-4 py-3">
                        <p dir="ltr" className="font-mono text-xs font-semibold text-navy">{p.transactionRef}</p>
                        <p className="text-xs text-slate-400">{p.amount}</p>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500">{fmtDate(p.createdAt)}</td>
                      <td className="px-4 py-3">
                        <span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${BADGES[p.status]}`}>
                          {t(`paymentStatus.${p.status}`)}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Settings */}
          <section className="h-fit rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="text-sm font-bold text-navy">{t("admin.settings")}</h2>
            <div className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-500">
                  {t("admin.instapayDestination")}
                </label>
                <input dir="ltr" value={dest} onChange={(e) => setDest(e.target.value)} className={inputClass} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-500">
                    {t("admin.priceAmount")}
                  </label>
                  <input dir="ltr" value={amount} onChange={(e) => setAmount(e.target.value)} className={inputClass} />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-500">
                    {t("admin.priceCurrency")}
                  </label>
                  <input dir="ltr" value={currency} onChange={(e) => setCurrency(e.target.value)} className={inputClass} />
                </div>
              </div>
              <button
                onClick={saveSettings}
                disabled={savingSettings}
                className="w-full rounded-lg bg-navy px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-brand-blue disabled:opacity-60"
              >
                {t("admin.save")}
              </button>
              {settingsMessage && (
                <p className="text-center text-xs font-medium text-brand-blue">{t(settingsMessage)}</p>
              )}
            </div>
          </section>
        </div>
      </main>

      {/* Detail modal */}
      {selected && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-navy/60 p-4 backdrop-blur-sm"
          onClick={() => !busy && setSelected(null)}
        >
          <div
            className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-bold text-navy">{selected.fullName}</h3>
                <span className={`mt-1 inline-block rounded-full px-2.5 py-1 text-[11px] font-bold ${BADGES[selected.status]}`}>
                  {t(`paymentStatus.${selected.status}`)}
                </span>
              </div>
              <button
                onClick={() => setSelected(null)}
                disabled={busy}
                aria-label="Close"
                className="text-slate-400 transition hover:text-navy"
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M18 6L6 18M6 6l12 12" /></svg>
              </button>
            </div>

            <dl className="mt-4 space-y-2 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-slate-400">{t("paymentForm.email")}</dt>
                <dd dir="ltr" className="font-medium text-navy">{selected.email}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-400">{t("paymentForm.phone")}</dt>
                <dd dir="ltr" className="font-medium text-navy">{selected.phone}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-400">{t("admin.transaction")}</dt>
                <dd dir="ltr" className="font-mono font-medium text-navy">{selected.transactionRef}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-400">{t("subscribe.amountLabel")}</dt>
                <dd className="font-medium text-navy">{selected.amount}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-400">{t("admin.submitted")}</dt>
                <dd className="font-medium text-navy">{fmtDate(selected.createdAt)}</dd>
              </div>
              {selected.reviewedAt && (
                <div className="flex justify-between gap-3">
                  <dt className="text-slate-400">{t("admin.reviewDate")}</dt>
                  <dd className="font-medium text-navy">{fmtDate(selected.reviewedAt)}</dd>
                </div>
              )}
            </dl>

            {/* Receipt */}
            <div className="mt-4">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">
                {t("admin.receipt")}
              </p>
              <a href={`/api/files/${selected.id}`} target="_blank" rel="noopener noreferrer">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`/api/files/${selected.id}`}
                  alt={t("admin.receipt")}
                  className="max-h-56 w-full rounded-lg border border-slate-200 object-contain bg-light-bg"
                  onError={(e) => {
                    (e.currentTarget as HTMLImageElement).style.display = "none";
                  }}
                />
              </a>
            </div>

            {/* Notes */}
            <div className="mt-4">
              <label className="mb-2 block text-xs font-semibold uppercase tracking-wide text-slate-400">
                {t("admin.notes")}
              </label>
              <textarea
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={t("admin.notesPlaceholder")}
                className="w-full resize-none rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-navy outline-none transition placeholder:text-slate-400 focus:border-electric focus:ring-2 focus:ring-electric/20"
              />
            </div>

            {message && (
              <p className="mt-3 rounded-lg border border-red-100 bg-red-50 px-3 py-2 text-xs text-red-600">
                {t(message)}
              </p>
            )}

            {(selected.status === "PENDING" || selected.status === "UNDER_REVIEW") && (
              <div className="mt-5 flex gap-3">
                <button
                  onClick={() => decide("approve")}
                  disabled={busy}
                  className="flex-1 rounded-lg bg-emerald-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-60"
                >
                  {busy ? "…" : t("admin.approve")}
                </button>
                <button
                  onClick={() => decide("reject")}
                  disabled={busy}
                  className="flex-1 rounded-lg bg-red-50 px-4 py-3 text-sm font-semibold text-red-600 transition hover:bg-red-100 disabled:opacity-60"
                >
                  {busy ? "…" : t("admin.reject")}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
