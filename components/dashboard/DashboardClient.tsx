"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { Logo } from "@/components/Logo";
import { useTranslation } from "@/lib/i18n/provider";

export type NotificationDto = {
  id: string;
  type: string;
  titleEn: string;
  titleAr: string;
  bodyEn: string;
  bodyAr: string;
  read: boolean;
  createdAt: string;
};

export function DashboardClient({
  name,
  isAdmin,
  notifications,
}: {
  name: string;
  isAdmin: boolean;
  notifications: NotificationDto[];
}) {
  const { t, locale } = useTranslation();
  const router = useRouter();
  const [marking, setMarking] = useState(false);

  const unread = notifications.filter((n) => !n.read).length;

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  async function markAllRead() {
    setMarking(true);
    try {
      await fetch("/api/notifications", { method: "POST" });
      router.refresh();
    } finally {
      setMarking(false);
    }
  }

  return (
    <div className="min-h-screen bg-light-bg">
      {/* Top bar */}
      <header className="border-b border-slate-200/70 bg-white/80 backdrop-blur">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-6 py-3">
          <div className="flex items-center gap-3">
            <Logo variant="icon" className="h-9 w-9" />
            <div>
              <p className="text-sm font-bold text-navy">{t("common.appName")}</p>
              <p className="text-[11px] text-slate-400">{t("dashboard.subtitle")}</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <LanguageSwitcher tone="light" />
            <Link
              href="/leads"
              className="rounded-lg bg-electric px-4 py-2 text-xs font-semibold text-white shadow-[0_8px_20px_rgba(69,165,255,0.3)] transition hover:bg-brand-blue"
            >
              {t("leads.title")}
            </Link>
            {isAdmin && (
              <Link
                href="/admin"
                className="rounded-lg bg-navy px-4 py-2 text-xs font-semibold text-white transition hover:bg-brand-blue"
              >
                {t("dashboard.adminPanel")}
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

      <main className="mx-auto max-w-5xl px-6 py-8">
        {/* Welcome hero */}
        <section className="overflow-hidden rounded-2xl bg-[linear-gradient(120deg,#101D35_0%,#1D70D6_170%)] p-7 shadow-[0_24px_60px_rgba(16,29,53,0.25)] sm:p-9">
          <p className="text-sm font-medium text-electric">{t("dashboard.subtitle")}</p>
          <h1 className="mt-2 text-2xl font-bold text-white sm:text-3xl">
            {t("dashboard.welcome").replace("{name}", name)}
          </h1>
          <p className="mt-2 text-sm text-white/60">{t("common.slogan")}</p>
        </section>

        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          {/* Notifications */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-[0_16px_50px_rgba(16,29,53,0.06)]">
            <div className="flex items-center justify-between gap-3">
              <h2 className="flex items-center gap-2 text-sm font-bold text-navy">
                {t("dashboard.notifications")}
                {unread > 0 && (
                  <span className="rounded-full bg-electric px-2 py-0.5 text-[10px] font-bold text-white">
                    {unread}
                  </span>
                )}
              </h2>
              {unread > 0 && (
                <button
                  onClick={markAllRead}
                  disabled={marking}
                  className="text-xs font-medium text-brand-blue transition hover:text-electric disabled:opacity-50"
                >
                  {t("dashboard.markAllRead")}
                </button>
              )}
            </div>

            <ul className="mt-4 space-y-3">
              {notifications.length === 0 && (
                <li className="rounded-lg bg-light-bg px-4 py-6 text-center text-sm text-slate-400">
                  {t("dashboard.noNotifications")}
                </li>
              )}
              {notifications.map((n) => (
                <li
                  key={n.id}
                  className={`rounded-lg border px-4 py-3 ${
                    n.read ? "border-slate-100 bg-white" : "border-electric/30 bg-electric/5"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-navy">
                      {locale === "ar" ? n.titleAr : n.titleEn}
                    </p>
                    {!n.read && <span className="h-2 w-2 shrink-0 rounded-full bg-electric" />}
                  </div>
                  <p className="mt-1 text-xs leading-5 text-slate-500">
                    {locale === "ar" ? n.bodyAr : n.bodyEn}
                  </p>
                  <p className="mt-1.5 text-[10px] text-slate-400">
                    {new Date(n.createdAt).toLocaleString(locale === "ar" ? "ar-EG" : "en-GB")}
                  </p>
                </li>
              ))}
            </ul>
          </section>

          {/* Quick links */}
          <section className="rounded-2xl border border-dashed border-slate-300 bg-white/60 p-6">
            <h2 className="text-sm font-bold text-navy">{t("leads.title")}</h2>
            <div className="mt-4 flex min-h-[180px] flex-col items-center justify-center gap-4 rounded-xl bg-light-bg px-6 text-center">
              <Logo variant="icon" className="h-12 w-12 opacity-40" />
              <p className="max-w-xs px-4 text-sm text-slate-500">{t("leads.subtitle")}</p>
              <Link
                href="/leads"
                className="rounded-lg bg-electric px-6 py-2.5 text-xs font-semibold text-white shadow-[0_10px_24px_rgba(69,165,255,0.35)] transition hover:bg-brand-blue"
              >
                {t("leads.open")}
              </Link>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
