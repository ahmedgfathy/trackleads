"use client";

import { useTranslation } from "@/lib/i18n/provider";
import { LOCALES, type Locale } from "@/lib/i18n/translations";

const LABELS: Record<Locale, string> = { en: "EN", ar: "ع" };

export function LanguageSwitcher({
  tone = "dark",
  className = "",
}: {
  tone?: "dark" | "light";
  className?: string;
}) {
  const { locale, setLocale } = useTranslation();

  const shell =
    tone === "dark"
      ? "border-white/20 bg-white/5"
      : "border-slate-200 bg-white shadow-sm";

  return (
    <div
      dir="ltr"
      className={`inline-flex items-center rounded-full border p-0.5 ${shell} ${className}`}
      role="group"
      aria-label="Language"
    >
      {LOCALES.map((code) => (
        <button
          key={code}
          type="button"
          onClick={() => setLocale(code)}
          aria-pressed={locale === code}
          className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
            locale === code
              ? "bg-electric text-white shadow"
              : tone === "dark"
                ? "text-white/70 hover:text-white"
                : "text-slate-500 hover:text-navy"
          }`}
        >
          {LABELS[code]}
        </button>
      ))}
    </div>
  );
}
