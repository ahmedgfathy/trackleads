"use client";

import Link from "next/link";
import { useState, type ChangeEvent, type FormEvent } from "react";
import { useTranslation } from "@/lib/i18n/provider";

type Member = {
  id: string;
  name: string;
  email: string;
  role: string;
  leadCount: number;
};

/**
 * Bulk lead transfer — e.g. a member with 100 leads leaves the job and the
 * manager moves everything to another member in one action.
 */
export function TransferPanel({
  currentUserId,
  users,
}: {
  currentUserId: string;
  users: Member[];
}) {
  const { t } = useTranslation();

  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<number | null>(null);

  const withLeads = users.filter((u) => u.leadCount > 0);
  const fromUser = users.find((u) => u.id === from);
  const targets = users.filter((u) => u.id !== from);
  const movedCount = fromUser?.leadCount ?? 0;

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (!from || !to || from === to) {
      setError("leads.transfer.errSelect");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/leads/transfer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fromUserId: from, toUserId: to }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(
          data.error === "noLeads"
            ? "leads.transfer.errNoLeads"
            : data.error === "sameUser"
              ? "leads.transfer.errSelect"
              : data.error === "userNotFound"
                ? "leads.transfer.errUserNotFound"
                : "leads.errGeneric",
        );
        return;
      }
      setDone(data.moved ?? 0);
      setFrom("");
      setTo("");
    } catch {
      setError("leads.errGeneric");
    } finally {
      setBusy(false);
    }
  }

  const selectClass =
    "w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-navy outline-none transition focus:border-electric focus:ring-2 focus:ring-electric/20";

  return (
    <div className="bg-light-bg">
      <main className="mx-auto max-w-2xl px-6 py-8">
        <Link
          href="/leads"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 transition hover:text-brand-blue"
        >
          ← {t("leads.backToList")}
        </Link>

        <h1 className="mt-3 text-2xl font-bold text-navy">{t("leads.transfer.title")}</h1>
        <p className="mt-1 text-sm text-slate-500">{t("leads.transfer.subtitle")}</p>

        {done !== null && (
          <div className="mt-5 rounded-lg border border-emerald-100 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
            {t("leads.transfer.done").replace("{count}", String(done))}
          </div>
        )}

        <form
          onSubmit={submit}
          className="mt-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-[0_16px_50px_rgba(16,29,53,0.06)]"
        >
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500">
              {t("leads.transfer.from")}
            </label>
            <select
              value={from}
              onChange={(e: ChangeEvent<HTMLSelectElement>) => setFrom(e.target.value)}
              className={selectClass}
            >
              <option value="">{t("leads.transfer.selectMember")}</option>
              {withLeads.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name} — {u.leadCount} {t("leads.transfer.leadsCount")}
                </option>
              ))}
            </select>
            {withLeads.length === 0 && (
              <p className="mt-2 text-xs text-slate-400">{t("leads.transfer.empty")}</p>
            )}
          </div>

          <div className="mt-4 flex items-center justify-center py-1 text-slate-300">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M12 5v14M5 12l7 7 7-7" />
            </svg>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500">
              {t("leads.transfer.to")}
            </label>
            <select
              value={to}
              onChange={(e: ChangeEvent<HTMLSelectElement>) => setTo(e.target.value)}
              className={selectClass}
            >
              <option value="">{t("leads.transfer.selectMember")}</option>
              {targets.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name} ({u.leadCount} {t("leads.transfer.leadsCount")})
                </option>
              ))}
            </select>
          </div>

          {from && to && from === to && (
            <p className="mt-4 rounded-lg border border-amber-100 bg-amber-50 px-3 py-2 text-xs text-amber-700">
              {t("leads.transfer.errSelect")}
            </p>
          )}
          {error && (
            <p className="mt-4 rounded-lg border border-red-100 bg-red-50 px-3 py-2 text-xs text-red-600">
              {t(error)}
            </p>
          )}

          <div className="mt-6 flex gap-3">
            <button
              type="submit"
              disabled={busy || !from || !to || from === to}
              className="flex-1 rounded-lg bg-electric px-4 py-3 text-sm font-semibold text-white shadow-[0_10px_24px_rgba(69,165,255,0.35)] transition hover:bg-brand-blue disabled:cursor-not-allowed disabled:opacity-60"
            >
              {busy
                ? t("leads.saving")
                : t("leads.transfer.confirm").replace("{count}", String(movedCount))}
            </button>
            <Link
              href="/leads"
              className="rounded-lg border border-slate-200 bg-white px-6 py-3 text-sm font-semibold text-slate-600 transition hover:border-electric"
            >
              {t("leads.cancel")}
            </Link>
          </div>
        </form>
      </main>
    </div>
  );
}
