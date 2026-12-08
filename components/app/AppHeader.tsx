"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { Logo } from "@/components/Logo";
import { useTranslation } from "@/lib/i18n/provider";

type Tab = { href: string; labelKey: string; adminOnly?: boolean };

/** The one and only app navbar — same tabs on every page, for every role. */
const TABS: Tab[] = [
  { href: "/dashboard", labelKey: "nav.dashboard" },
  { href: "/leads", labelKey: "leads.title" },
  { href: "/admin", labelKey: "admin.title", adminOnly: true },
  { href: "/admin/audit", labelKey: "admin.audit.title", adminOnly: true },
  { href: "/admin/users", labelKey: "users.title", adminOnly: true },
];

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
              const active = pathname === tab.href;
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
    </header>
  );
}
