"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { Logo } from "@/components/Logo";
import { useTranslation } from "@/lib/i18n/provider";

export default function ForgotPasswordPage() {
  const { t } = useTranslation();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError("forgot.invalidEmail");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/auth/forgot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      if (!res.ok) {
        setError("common.genericError");
        return;
      }
      setSent(true);
    } catch {
      setError("common.genericError");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-light-bg p-6">
      <div className="absolute end-4 top-4">
        <LanguageSwitcher tone="light" />
      </div>

      <div className="w-full max-w-md rounded-2xl border border-white bg-white/85 p-7 shadow-[0_24px_70px_rgba(16,29,53,0.14)] backdrop-blur sm:p-8">
        <Link href="/login" className="mb-6 inline-block">
          <Logo variant="horizontal" className="h-9 w-auto" withDescriptor={false} />
        </Link>

        <h1 className="text-2xl font-bold text-navy">{t("forgot.title")}</h1>
        <p className="mt-2 text-sm leading-6 text-slate-500">{t("forgot.desc")}</p>

        {sent ? (
          <div className="mt-6 rounded-lg border border-emerald-100 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
            {t("forgot.sent")}
          </div>
        ) : (
          <form onSubmit={submit} className="mt-6 space-y-4">
            <div>
              <label htmlFor="email" className="mb-1.5 block text-sm font-medium text-navy/80">
                {t("forgot.email")}
              </label>
              <input
                id="email"
                type="email"
                autoComplete="email"
                required
                dir="ltr"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm text-navy outline-none transition placeholder:text-slate-400 focus:border-electric focus:ring-2 focus:ring-electric/20"
              />
            </div>

            {error && (
              <div role="alert" className="rounded-lg border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-600">
                {t(error)}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-electric px-4 py-3 text-sm font-semibold text-white shadow-[0_10px_24px_rgba(69,165,255,0.35)] transition hover:bg-brand-blue disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? t("forgot.sending") : t("forgot.sendLink")}
            </button>
          </form>
        )}

        <p className="mt-6 text-center text-sm">
          <Link href="/login" className="font-medium text-brand-blue transition hover:text-electric">
            {t("forgot.backToLogin")}
          </Link>
        </p>
      </div>
    </div>
  );
}
