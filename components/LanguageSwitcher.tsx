"use client";

import { useTranslation } from "@/lib/i18n/provider";

export function LanguageSwitcher({
  tone = "dark",
  className = "",
}: {
  tone?: "dark" | "light";
  className?: string;
}) {
  const { locale, setLocale, t } = useTranslation();

  const shell =
    tone === "dark"
      ? "border-white/20 bg-white/5 text-white/80 hover:border-white/40 hover:text-white"
      : "border-slate-200 bg-white text-slate-500 shadow-sm hover:border-electric hover:text-brand-blue";

  return (
    <button
      type="button"
      dir="ltr"
      onClick={() => setLocale(locale === "en" ? "ar" : "en")}
      aria-label={t("common.switchLanguage")}
      title={t("common.switchLanguage")}
      className={`inline-flex h-9 w-9 items-center justify-center rounded-full border transition-colors ${shell} ${className}`}
    >
      {/* Globe icon — click toggles EN ⇄ ع */}
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="9" />
        <path d="M3 12h18" />
        <path d="M12 3a15 15 0 0 1 0 18a15 15 0 0 1 0-18z" />
      </svg>
    </button>
  );
}
