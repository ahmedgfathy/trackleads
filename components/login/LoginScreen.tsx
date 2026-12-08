"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { Logo } from "@/components/Logo";
import { useTranslation } from "@/lib/i18n/provider";

const ERROR_KEYS: Record<string, string> = {
  invalid: "login.errorInvalid",
  pending: "login.errorPending",
  rejected: "login.errorRejected",
  suspended: "login.errorSuspended",
};

function IconTarget() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <circle cx="12" cy="12" r="8" />
      <circle cx="12" cy="12" r="3" />
      <path d="M12 2v3M12 19v3M2 12h3M19 12h3" />
    </svg>
  );
}

function IconRefresh() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 12a9 9 0 1 1-2.64-6.36" />
      <path d="M21 3v6h-6" />
    </svg>
  );
}

function IconChart() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />
    </svg>
  );
}

const FEATURE_ICONS = [IconTarget, IconRefresh, IconChart];

export function LoginScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const videoRef = useRef<HTMLVideoElement>(null);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [videoOk, setVideoOk] = useState(true);
  const [allowMotion, setAllowMotion] = useState(true);
  // The 1.6 MB background video is mounted only after first paint + idle, so
  // the login page paints instantly with the poster image instead.
  const [videoOn, setVideoOn] = useState(false);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setAllowMotion(false);
    }
  }, []);

  useEffect(() => {
    if (!allowMotion) return;
    let cancelled = false;
    let usedIdle = false;
    let handle = 0;
    const mount = () => {
      if (!cancelled) setVideoOn(true);
    };
    if (typeof window.requestIdleCallback === "function") {
      usedIdle = true;
      handle = window.requestIdleCallback(mount, { timeout: 2500 });
    } else {
      handle = window.setTimeout(mount, 1500);
    }
    return () => {
      cancelled = true;
      if (usedIdle) window.cancelIdleCallback(handle);
      else window.clearTimeout(handle);
    };
  }, [allowMotion]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, remember }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(ERROR_KEYS[data.error] ?? "common.genericError");
        return;
      }
      router.push(data.role === "ADMIN" ? "/admin" : "/dashboard");
      router.refresh();
    } catch {
      setError("common.genericError");
    } finally {
      setLoading(false);
    }
  }

  const features = [1, 2, 3].map((i) => ({
    title: t(`login.left.feature${i}Title`),
    desc: t(`login.left.feature${i}Desc`),
    Icon: FEATURE_ICONS[i - 1],
  }));

  return (
    <div className="flex min-h-screen flex-col lg:flex-row">
      {/* ── Left: video splash ─────────────────────────────── */}
      <div className="relative min-h-[300px] overflow-hidden bg-navy lg:min-h-screen lg:w-[57%]">
        {/* Static fallback beneath the video */}
        <div className="absolute inset-0 bg-[linear-gradient(135deg,#101D35_0%,#1D70D6_160%)]" />
        {/* Poster paints immediately (47 KB); the 1.6 MB video mounts on idle */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/video/login-poster.jpg"
          alt=""
          aria-hidden="true"
          className="absolute inset-0 h-full w-full object-cover"
        />
        {allowMotion && videoOk && videoOn && (
          <video
            ref={videoRef}
            autoPlay
            muted
            loop
            playsInline
            preload="auto"
            poster="/video/login-poster.jpg"
            className="absolute inset-0 h-full w-full object-cover"
            onError={() => setVideoOk(false)}
          >
            <source src="/video/login-bg.mp4" type="video/mp4" />
          </video>
        )}
        {/* Dark navy overlay (72%) */}
        <div className="absolute inset-0 bg-navy/[.74]" />
        <div className="absolute inset-0 bg-[linear-gradient(to_top,rgba(16,29,53,0.9),transparent_45%)]" />

        <div className="relative z-10 flex h-full flex-col justify-between gap-8 p-7 sm:p-10 lg:p-12">
          <Logo variant="horizontal-white" className="h-10 w-auto sm:h-12" />

          <div className="max-w-2xl">
            <h1 className="text-3xl font-bold leading-tight tracking-tight text-white sm:text-4xl lg:text-5xl">
              {t("login.left.headline")}
            </h1>
            <p className="mt-4 max-w-xl text-base leading-7 text-white/70 sm:text-lg">
              {t("login.left.description")}
            </p>

            <ul className="mt-8 hidden gap-4 sm:grid sm:grid-cols-3">
              {features.map(({ title, desc, Icon }) => (
                <li
                  key={title}
                  className="rounded-xl border border-white/10 bg-white/5 p-4 backdrop-blur-sm"
                >
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-electric/15 text-electric">
                    <Icon />
                  </span>
                  <p className="mt-3 text-sm font-semibold text-white">{title}</p>
                  <p className="mt-1 text-xs leading-5 text-white/55">{desc}</p>
                </li>
              ))}
            </ul>
          </div>

          <p className="hidden text-sm text-white/35 lg:block">{t("common.slogan")}</p>
        </div>
      </div>

      {/* ── Right: login card ──────────────────────────────── */}
      <div className="relative flex flex-1 items-center justify-center bg-light-bg p-6 sm:p-10">
        <div className="absolute end-4 top-4 sm:end-6 sm:top-6">
          <LanguageSwitcher tone="light" />
        </div>

        <div className="w-full max-w-md rounded-2xl border border-white bg-white/85 p-7 shadow-[0_24px_70px_rgba(16,29,53,0.14)] backdrop-blur sm:p-8">
          <div className="lg:hidden">
            <Logo variant="horizontal" className="mb-6 h-9 w-auto" withDescriptor={false} />
          </div>

          <h2 className="text-2xl font-bold text-navy">{t("login.welcomeBack")}</h2>
          <p className="mt-1 text-sm text-slate-500">{t("login.signInSubtitle")}</p>

          <form onSubmit={submit} className="mt-6 space-y-4">
            <div>
              <label htmlFor="email" className="mb-1.5 block text-sm font-medium text-navy/80">
                {t("login.email")}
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

            <div>
              <label htmlFor="password" className="mb-1.5 block text-sm font-medium text-navy/80">
                {t("login.password")}
              </label>
              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  dir="ltr"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-4 py-3 pe-11 text-sm text-navy outline-none transition placeholder:text-slate-400 focus:border-electric focus:ring-2 focus:ring-electric/20"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? t("login.hidePassword") : t("login.showPassword")}
                  className="absolute end-3 top-1/2 -translate-y-1/2 text-slate-400 transition hover:text-navy"
                >
                  {showPassword ? (
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                      <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                      <path d="M1 1l22 22" />
                      <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
                    </svg>
                  ) : (
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                      <circle cx="12" cy="12" r="3" />
                    </svg>
                  )}
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-600">
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={(e) => setRemember(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 accent-electric"
                />
                {t("login.rememberMe")}
              </label>
              <Link
                href="/forgot-password"
                className="text-sm font-medium text-brand-blue transition hover:text-electric"
              >
                {t("login.forgotPassword")}
              </Link>
            </div>

            {error && (
              <div role="alert" className="rounded-lg border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-600">
                {t(error)}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-electric px-4 py-3 text-sm font-semibold text-white shadow-[0_10px_24px_rgba(69,165,255,0.35)] transition hover:bg-brand-blue disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading && (
                <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none">
                  <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" className="opacity-25" />
                  <path d="M4 12a8 8 0 0 1 8-8" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
                </svg>
              )}
              {loading ? t("login.submitting") : t("login.signIn")}
            </button>

            <p className="text-center text-sm text-slate-500">
              {t("login.noAccount")}{" "}
              <Link href="/subscribe" className="font-semibold text-brand-blue transition hover:text-electric">
                {t("login.subscribeNow")}
              </Link>
            </p>
          </form>
        </div>
      </div>
    </div>
  );
}
