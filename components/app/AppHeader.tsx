"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { Logo } from "@/components/Logo";
import { useTranslation } from "@/lib/i18n/provider";

type Tab = {
  href: string;
  labelKey: string;
  adminOnly?: boolean;
  /** "exact" = active only on the route itself; "section" = active anywhere below it. */
  match?: "exact" | "section";
};

/** The one and only app navbar — same tabs on every page, for every role. */
const TABS: Tab[] = [
  { href: "/dashboard", labelKey: "nav.dashboard" },
  { href: "/leads", labelKey: "leads.title" },
  { href: "/admin", labelKey: "nav.administrator", adminOnly: true, match: "section" },
];

/** Second row shown only inside the Administrator section (/admin*). */
const ADMIN_SUB_TABS: Tab[] = [
  { href: "/admin", labelKey: "admin.title" },
  { href: "/admin/audit", labelKey: "admin.audit.title" },
  { href: "/admin/users", labelKey: "users.title" },
  { href: "/admin/dropdowns", labelKey: "dropdowns.title" },
];

function isActive(tab: Tab, pathname: string): boolean {
  return tab.match === "section"
    ? pathname === tab.href || pathname.startsWith(`${tab.href}/`)
    : pathname === tab.href;
}

export function AppHeader({
  name,
  role,
  isAdmin,
}: {
  name: string;
  role: string;
  isAdmin: boolean;
}) {
  const { t } = useTranslation();
  const pathname = usePathname();
  const router = useRouter();

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  const tabs = TABS.filter((tab) => !tab.adminOnly || isAdmin);
  const inAdminSection =
    isAdmin && (pathname === "/admin" || pathname.startsWith("/admin/"));

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/70 bg-white/80 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-6 py-3">
        {/* Brand + tabs (static, identical on every route) */}
        <div className="flex flex-wrap items-center gap-3">
          <Link href="/dashboard" className="flex shrink-0 items-center gap-2.5">
            <Logo variant="icon" className="h-9 w-9" />
            <span className="text-sm font-bold text-navy">{t("common.appName")}</span>
          </Link>

          <nav className="flex flex-wrap items-center gap-1">
            {tabs.map((tab) => {
              const active = isActive(tab, pathname);
              return (
                <Link
                  key={tab.href}
                  href={tab.href}
                  aria-current={active ? "page" : undefined}
                  className={`rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${
                    active
                      ? "bg-electric text-white shadow-[0_6px_16px_rgba(69,165,255,0.3)]"
                      : "text-slate-500 hover:bg-electric/10 hover:text-brand-blue"
                  }`}
                >
                  {t(tab.labelKey)}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* User + language + sign out (also static) */}
        <div className="flex items-center gap-3">
          <div className="hidden text-end sm:block">
            <p className="text-xs font-semibold text-navy">{name}</p>
            <p className="text-[10px] text-slate-400">{t(`users.roles.${role}`)}</p>
          </div>
          <LanguageSwitcher tone="light" />
          <button
            onClick={logout}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-600 transition hover:border-electric hover:text-brand-blue"
          >
            {t("dashboard.logout")}
          </button>
        </div>
      </div>

      {/* Administrator sub-tabs — part of the same sticky header, so this row
          is stable across Payment Verification / Audit Trail / User Management. */}
      {inAdminSection && (
        <nav className="border-t border-slate-100 bg-white/60">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-1 px-6 py-2">
            {ADMIN_SUB_TABS.map((tab) => {
              const active = isActive(tab, pathname);
              return (
                <Link
                  key={tab.href}
                  href={tab.href}
                  aria-current={active ? "page" : undefined}
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                    active
                      ? "bg-navy text-white"
                      : "text-slate-500 hover:bg-slate-100 hover:text-navy"
                  }`}
                >
                  {t(tab.labelKey)}
                </Link>
              );
            })}
          </div>
        </nav>
      )}
    </header>
  );
}
