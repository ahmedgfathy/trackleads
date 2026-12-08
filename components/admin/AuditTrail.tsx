"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { Logo } from "@/components/Logo";
import { useTranslation } from "@/lib/i18n/provider";

export type AuditRowDto = {
  id: string;
  action: string;
  category: string;
  result: string;
  actorEmail: string | null;
  actorRole: string | null;
  entity: string | null;
  entityId: string | null;
  ip: string | null;
  details: string | null;
  createdAt: string;
};

type Filters = {
  category: string;
  result: string;
  q: string;
  page: number;
  pageSize: number;
};

const CATEGORY_KEYS = [
  "AUTH",
  "PAYMENT",
  "DATA",
  "SECURITY",
  "ERROR",
  "SETTINGS",
  "NOTIFICATION",
  "ACCESS",
];

const CATEGORY_STYLES: Record<string, string> = {
  AUTH: "bg-blue-50 text-blue-600",
  PAYMENT: "bg-violet-50 text-violet-600",
  DATA: "bg-sky-50 text-sky-600",
  SECURITY: "bg-red-50 text-red-600",
  ERROR: "bg-orange-50 text-orange-600",
  SETTINGS: "bg-slate-100 text-slate-600",
  NOTIFICATION: "bg-amber-50 text-amber-600",
  ACCESS: "bg-emerald-50 text-emerald-700",
  GENERAL: "bg-slate-100 text-slate-500",
};

function buildHref(filters: {
  category?: string;
  result?: string;
  q?: string;
  page?: number;
}) {
  const params = new URLSearchParams();
  if (filters.category && filters.category !== "ALL") params.set("category", filters.category);
  if (filters.result && filters.result !== "ALL") params.set("result", filters.result);
  if (filters.q) params.set("q", filters.q);
  if (filters.page && filters.page > 1) params.set("page", String(filters.page));
  const qs = params.toString();
  return `/admin/audit${qs ? `?${qs}` : ""}`;
}

export function AuditTrail({
  rows,
  stats,
  filters,
  adminName,
}: {
  rows: AuditRowDto[];
  stats: { total: number; failures: number; allTime: number };
  filters: Filters;
  adminName: string;
}) {
  const { t, locale } = useTranslation();
  const router = useRouter();
  const [search, setSearch] = useState(filters.q);

  const fmtDate = (iso: string) =>
    new Date(iso).toLocaleString(locale === "ar" ? "ar-EG" : "en-GB");

  function submitSearch(event: FormEvent) {
    event.preventDefault();
    router.push(buildHref({ category: filters.category, result: filters.result, q: search.trim() }));
  }

  const totalPages = Math.max(1, Math.ceil(stats.total / filters.pageSize));
  const canPrev = filters.page > 1;
  const canNext = filters.page < totalPages;

  const resultFilters: Array<{ key: string; label: string }> = [
    { key: "ALL", label: t("admin.audit.all") },
    { key: "SUCCESS", label: t("admin.audit.success") },
    { key: "FAILURE", label: t("admin.audit.failure") },
  ];

  return (
    <div className="min-h-screen bg-light-bg">
      {/* Top bar */}
      <header className="border-b border-slate-200/70 bg-white/80 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-6 py-3">
          <div className="flex items-center gap-3">
            <Logo variant="icon" className="h-9 w-9" />
            <div>
              <p className="text-sm font-bold text-navy">{t("admin.audit.title")}</p>
              <p className="text-[11px] text-slate-400">{adminName}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <LanguageSwitcher tone="light" />
            <Link
              href="/admin"
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-600 transition hover:border-electric hover:text-brand-blue"
            >
              {t("admin.title")}
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-8">
        <h1 className="text-2xl font-bold text-navy">{t("admin.audit.title")}</h1>
        <p className="mt-1 text-sm text-slate-500">{t("admin.audit.subtitle")}</p>

        {/* Stats */}
        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <p className="text-xs font-medium text-slate-400">{t("admin.audit.statEntries")}</p>
            <p className="mt-1 text-3xl font-bold text-navy">{stats.total}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <p className="text-xs font-medium text-slate-400">{t("admin.audit.statFailures")}</p>
            <p className="mt-1 text-3xl font-bold text-red-500">{stats.failures}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <p className="text-xs font-medium text-slate-400">{t("admin.audit.statAllTime")}</p>
            <p className="mt-1 text-3xl font-bold text-navy">{stats.allTime}</p>
          </div>
        </div>

        {/* Filters */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            <Link
              href={buildHref({ result: filters.result, q: filters.q })}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                filters.category === "ALL"
                  ? "bg-electric text-white"
                  : "border border-slate-200 bg-white text-slate-500 hover:border-electric"
              }`}
            >
              {t("admin.audit.all")}
            </Link>
            {CATEGORY_KEYS.map((key) => (
              <Link
                key={key}
                href={buildHref({ category: key, result: filters.result, q: filters.q })}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  filters.category === key
                    ? "bg-electric text-white"
                    : "border border-slate-200 bg-white text-slate-500 hover:border-electric"
                }`}
              >
                {t(`admin.audit.categories.${key}`)}
              </Link>
            ))}
          </div>

          <form onSubmit={submitSearch} className="flex items-center gap-2">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t("admin.audit.searchPlaceholder")}
              dir="ltr"
              className="w-56 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-navy outline-none transition placeholder:text-slate-400 focus:border-electric focus:ring-2 focus:ring-electric/20"
            />
            <button
              type="submit"
              className="rounded-lg bg-navy px-4 py-2 text-xs font-semibold text-white transition hover:bg-brand-blue"
            >
              {t("admin.audit.search")}
            </button>
          </form>
        </div>

        {/* Result filter */}
        <div className="mt-3 flex flex-wrap gap-2">
          {resultFilters.map((rf) => (
            <Link
              key={rf.key}
              href={buildHref({ category: filters.category, result: rf.key, q: filters.q })}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                filters.result === rf.key
                  ? "bg-navy text-white"
                  : "border border-slate-200 bg-white text-slate-500 hover:border-electric"
              }`}
            >
              {rf.label}
            </Link>
          ))}
        </div>

        {/* Table */}
        <div className="mt-4 overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="w-full min-w-[900px] text-sm">
            <thead>
              <tr className="border-b border-slate-100 bg-light-bg text-xs font-semibold uppercase tracking-wide text-slate-400">
                <th className="px-4 py-3 text-start">{t("admin.audit.time")}</th>
                <th className="px-4 py-3 text-start">{t("admin.audit.action")}</th>
                <th className="px-4 py-3 text-start">{t("admin.audit.result")}</th>
                <th className="px-4 py-3 text-start">{t("admin.audit.actor")}</th>
                <th className="px-4 py-3 text-start">{t("admin.audit.object")}</th>
                <th className="px-4 py-3 text-start">{t("admin.audit.details")}</th>
                <th className="px-4 py-3 text-start">{t("admin.audit.ip")}</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center text-slate-400">
                    {t("admin.audit.empty")}
                  </td>
                </tr>
              )}
              {rows.map((row) => (
                <tr key={row.id} className="border-b border-slate-50 last:border-0 align-top">
                  <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-500">
                    {fmtDate(row.createdAt)}
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-mono text-xs font-semibold text-navy">{row.action}</p>
                    <span
                      className={`mt-1 inline-block rounded px-1.5 py-0.5 text-[10px] font-bold ${
                        CATEGORY_STYLES[row.category] ?? CATEGORY_STYLES.GENERAL
                      }`}
                    >
                      {row.category}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${
                        row.result === "SUCCESS"
                          ? "bg-emerald-50 text-emerald-600"
                          : "bg-red-50 text-red-600"
                      }`}
                    >
                      {row.result === "SUCCESS"
                        ? t("admin.audit.success")
                        : t("admin.audit.failure")}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    {row.actorEmail ? (
                      <>
                        <p dir="ltr" className="text-xs font-medium text-navy">
                          {row.actorEmail}
                        </p>
                        {row.actorRole && (
                          <p className="text-[10px] text-slate-400">{row.actorRole}</p>
                        )}
                      </>
                    ) : (
                      <span className="text-xs text-slate-400">{t("admin.audit.system")}</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    {row.entity ? (
                      <>
                        <p className="text-xs font-medium text-navy">{row.entity}</p>
                        {row.entityId && (
                          <p dir="ltr" className="max-w-[140px] truncate font-mono text-[10px] text-slate-400">
                            {row.entityId}
                          </p>
                        )}
                      </>
                    ) : (
                      <span className="text-xs text-slate-300">—</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    {row.details ? (
                      <details className="max-w-[240px]">
                        <summary className="cursor-pointer select-none text-xs text-brand-blue">
                          {t("admin.audit.showDetails")}
                        </summary>
                        <pre className="mt-1 max-h-40 overflow-auto whitespace-pre-wrap break-all rounded bg-light-bg p-2 text-[10px] leading-4 text-slate-600">
                          {row.details}
                        </pre>
                      </details>
                    ) : (
                      <span className="text-xs text-slate-300">—</span>
                    )}
                  </td>
                  <td dir="ltr" className="px-4 py-3 font-mono text-[11px] text-slate-400">
                    {row.ip ?? "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="mt-4 flex items-center justify-between">
          <p className="text-xs text-slate-400">
            {t("admin.audit.pageOf")
              .replace("{page}", String(filters.page))
              .replace("{total}", String(totalPages))}
          </p>
          <div className="flex gap-2">
            {canPrev && (
              <Link
                href={buildHref({
                  category: filters.category,
                  result: filters.result,
                  q: filters.q,
                  page: filters.page - 1,
                })}
                className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-600 transition hover:border-electric hover:text-brand-blue"
              >
                ← {t("admin.audit.prev")}
              </Link>
            )}
            {canNext && (
              <Link
                href={buildHref({
                  category: filters.category,
                  result: filters.result,
                  q: filters.q,
                  page: filters.page + 1,
                })}
                className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-600 transition hover:border-electric hover:text-brand-blue"
              >
                {t("admin.audit.next")} →
              </Link>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
