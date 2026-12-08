"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useTranslation } from "@/lib/i18n/provider";
import { STATUS_COLORS, type DropdownValue } from "@/lib/leads";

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

export function LeadsWorkspace({
  session,
  leads,
  counts,
  viewAll,
  filters,
  statuses,
  sources,
  canCreate,
  canManageLists,
  canTransfer,
}: {
  session: { id: string; name: string; role: string };
  leads: LeadDto[];
  counts: Record<string, number>;
  viewAll: boolean;
  filters: { status: string; q: string; scope: string };
  statuses: DropdownValue[];
  sources: DropdownValue[];
  canCreate: boolean;
  canManageLists: boolean;
  canTransfer: boolean;
}) {
  const { t, locale } = useTranslation();
  const router = useRouter();

  const [search, setSearch] = useState(filters.q);
  const [modal, setModal] = useState<"delete" | null>(null);
  const [active, setActive] = useState<LeadDto | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [flash, setFlash] = useState<string | null>(null);

  const fmtDate = (iso: string) =>
    new Date(iso).toLocaleDateString(locale === "ar" ? "ar-EG" : "en-GB");

  // Master-data label lookup (falls back to the raw key for retired values).
  const statusMap = new Map(statuses.map((s) => [s.key, s]));
  const sourceMap = new Map(sources.map((s) => [s.key, s]));
  const statusLabel = (key: string) => {
    const row = statusMap.get(key);
    return row ? (locale === "ar" ? row.labelAr : row.labelEn) : key;
  };
  const sourceLabel = (key: string) => {
    const row = sourceMap.get(key);
    return row ? (locale === "ar" ? row.labelAr : row.labelEn) : key;
  };
  const statusColor = (key: string) =>
    STATUS_COLORS[statusMap.get(key)?.color ?? ""] ?? "bg-slate-100 text-slate-500";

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

  function openDelete(lead: LeadDto) {
    setActive(lead);
    setError(null);
    setModal("delete");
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

  const statusChips: Array<{ key: string; label: string }> = [
    { key: "ALL", label: t("leads.allStatuses") },
    ...statuses.map((s) => ({ key: s.key, label: locale === "ar" ? s.labelAr : s.labelEn })),
  ];

  return (
    <div className="bg-light-bg">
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

          <div className="flex flex-wrap items-center gap-2">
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
            {canTransfer && (
              <Link
                href="/leads/transfer"
                className="rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-600 transition hover:border-electric hover:text-brand-blue"
              >
                ⇄ {t("leads.transfer.action")}
              </Link>
            )}
            {canManageLists && (
              <Link
                href="/admin/dropdowns"
                className="rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-600 transition hover:border-electric hover:text-brand-blue"
              >
                ⚙ {t("dropdowns.action")}
              </Link>
            )}
            {canCreate && (
              <Link
                href="/leads/new"
                className="rounded-lg bg-electric px-4 py-2.5 text-xs font-semibold text-white shadow-[0_10px_24px_rgba(69,165,255,0.35)] transition hover:bg-brand-blue"
              >
                + {t("leads.newLead")}
              </Link>
            )}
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
                    {sourceLabel(lead.source)}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${statusColor(lead.status)}`}
                    >
                      {statusLabel(lead.status)}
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
                        <Link
                          href={`/leads/${lead.id}/edit`}
                          className="rounded-lg border border-slate-200 px-3 py-1.5 text-[11px] font-semibold text-slate-600 transition hover:border-electric hover:text-brand-blue"
                        >
                          {t("leads.edit")}
                        </Link>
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

      {/* Delete confirm (create/edit are pages now) */}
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
