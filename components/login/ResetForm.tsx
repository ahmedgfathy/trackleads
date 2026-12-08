"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { Logo } from "@/components/Logo";
import { useTranslation } from "@/lib/i18n/provider";

export function ResetForm({ token }: { token: string }) {
  const { t } = useTranslation();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const tokenValid = token.length >= 10;

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (!password || !confirm) {
      setError("reset.errRequired");
      return;
    }
    if (password.length < 8) {
      setError("reset.errPassword");
      return;
    }
    if (password !== confirm) {
      setError("reset.errMismatch");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/auth/reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      });
      if (!res.ok) {
        setError("reset.invalidToken");
        return;
      }
      setDone(true);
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

        <h1 className="text-2xl font-bold text-navy">{t("reset.title")}</h1>

        {!tokenValid ? (
          <div className="mt-6 rounded-lg border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-600">
            {t("reset.invalidToken")}
          </div>
        ) : done ? (
          <div className="mt-6 space-y-4">
            <div className="rounded-lg border border-emerald-100 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
              {t("reset.success")}
            </div>
            <Link
              href="/login"
              className="block w-full rounded-lg bg-electric px-4 py-3 text-center text-sm font-semibold text-white transition hover:bg-brand-blue"
            >
              {t("pending.goToLogin")}
            </Link>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-6 space-y-4">
            <div>
              <label htmlFor="new-password" className="mb-1.5 block text-sm font-medium text-navy/80">
                {t("reset.newPassword")}
              </label>
              <input
                id="new-password"
                type="password"
                autoComplete="new-password"
                required
                dir="ltr"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm text-navy outline-none transition focus:border-electric focus:ring-2 focus:ring-electric/20"
              />
            </div>
            <div>
              <label htmlFor="confirm-password" className="mb-1.5 block text-sm font-medium text-navy/80">
                {t("reset.confirmPassword")}
              </label>
              <input
                id="confirm-password"
                type="password"
                autoComplete="new-password"
                required
                dir="ltr"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm text-navy outline-none transition focus:border-electric focus:ring-2 focus:ring-electric/20"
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
              {loading ? t("reset.submitting") : t("reset.submit")}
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
