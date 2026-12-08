"use client";

import Link from "next/link";
import { useEffect } from "react";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { Logo } from "@/components/Logo";
import { useTranslation } from "@/lib/i18n/provider";

type Props = { refCode: string; status: string | null };

const STYLES: Record<string, { ring: string; text: string; bg: string }> = {
  PENDING: { ring: "bg-amber-50 text-amber-600", text: "text-amber-600", bg: "bg-amber-50" },
  UNDER_REVIEW: { ring: "bg-blue-50 text-blue-600", text: "text-blue-600", bg: "bg-blue-50" },
  APPROVED: { ring: "bg-emerald-50 text-emerald-600", text: "text-emerald-600", bg: "bg-emerald-50" },
  REJECTED: { ring: "bg-red-50 text-red-600", text: "text-red-600", bg: "bg-red-50" },
};

export function PaymentStatus({ refCode, status }: Props) {
  const { t } = useTranslation();

  // Auto-refresh while the payment is still being reviewed
  useEffect(() => {
    if (!status || status === "APPROVED" || status === "REJECTED") return;
    const id = setInterval(() => window.location.reload(), 20000);
    return () => clearInterval(id);
  }, [status]);

  const notFound = !status;
  const reviewed = status === "APPROVED" || status === "REJECTED";
  const style = STYLES[status ?? "PENDING"] ?? STYLES.PENDING;

  const statusLabel = status
    ? t(`pending.status${status === "PENDING" ? "Pending" : status === "UNDER_REVIEW" ? "UnderReview" : status === "APPROVED" ? "Approved" : "Rejected"}`)
    : t("pending.checking");

  return (
    <div className="min-h-screen bg-light-bg">
      <header className="border-b border-slate-200/70 bg-white/70 backdrop-blur">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-6 py-4">
          <Link href="/login">
            <Logo variant="horizontal" className="h-9 w-auto" withDescriptor={false} />
          </Link>
          <LanguageSwitcher tone="light" />
        </div>
      </header>

      <main className="mx-auto max-w-xl px-6 py-12">
        <div className="rounded-2xl border border-slate-200 bg-white p-7 text-center shadow-[0_20px_60px_rgba(16,29,53,0.08)] sm:p-9">
          <span className={`mx-auto flex h-16 w-16 items-center justify-center rounded-full ${style.ring}`}>
            {notFound ? (
              <span className="text-2xl">🔍</span>
            ) : status === "APPROVED" ? (
              <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6L9 17l-5-5" /></svg>
            ) : status === "REJECTED" ? (
              <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M18 6L6 18M6 6l12 12" /></svg>
            ) : (
              <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 3" /></svg>
            )}
          </span>

          <p className={`mt-5 inline-block rounded-full px-3 py-1 text-xs font-bold tracking-wide ${style.bg} ${style.text}`}>
            {notFound ? t("pending.checking") : statusLabel}
          </p>

          {!notFound && (
            <>
              <h1 className="mt-4 text-2xl font-bold text-navy">
                {status === "APPROVED"
                  ? t("pending.approvedTitle")
                  : status === "REJECTED"
                    ? t("pending.rejectedTitle")
                    : t("pending.title")}
              </h1>
              <p className="mt-3 text-sm leading-6 text-slate-500">
                {status === "APPROVED"
                  ? `${t("pending.approvedBody")} ${t("pending.activationMessage")}`
                  : status === "REJECTED"
                    ? t("pending.rejectedBody")
                    : t("pending.body")}
              </p>
            </>
          )}

          {refCode && (
            <p className="mt-5 rounded-lg bg-light-bg px-4 py-3 text-sm text-slate-500">
              {t("pending.yourRef")}:{" "}
              <span dir="ltr" className="font-mono font-semibold text-navy">{refCode}</span>
            </p>
          )}

          {!reviewed && !notFound && (
            <p className="mt-4 flex items-center justify-center gap-2 text-xs text-slate-400">
              <span className="inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-electric" />
              {t("pending.checking")}
            </p>
          )}

          <div className="mt-7 flex flex-col gap-3">
            {status === "APPROVED" && (
              <Link
                href="/login"
                className="rounded-lg bg-electric px-6 py-3 text-sm font-semibold text-white shadow-[0_10px_24px_rgba(69,165,255,0.35)] transition hover:bg-brand-blue"
              >
                {t("pending.goToLogin")}
              </Link>
            )}
            {status === "REJECTED" && (
              <a
                href="mailto:support@trackleads.app"
                className="rounded-lg bg-electric px-6 py-3 text-sm font-semibold text-white transition hover:bg-brand-blue"
              >
                {t("common.contactSupport")}
              </a>
            )}
            <Link
              href="/login"
              className="rounded-lg border border-slate-200 bg-white px-6 py-3 text-sm font-semibold text-navy transition hover:border-electric hover:text-brand-blue"
            >
              {t("subscribe.backToLogin")}
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
