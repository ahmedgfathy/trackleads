"use client";

import Link from "next/link";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { Logo } from "@/components/Logo";
import { useTranslation } from "@/lib/i18n/provider";
import type { Settings } from "@/lib/settings";

export function SubscribeIntro({ settings }: { settings: Settings }) {
  const { t } = useTranslation();

  const steps = [
    { key: "step1", icon: "💳" },
    { key: "step2", icon: "📄" },
    { key: "step3", icon: "✅" },
  ];

  return (
    <div className="min-h-screen bg-light-bg">
      <header className="border-b border-slate-200/70 bg-white/70 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
          <Link href="/login">
            <Logo variant="horizontal" className="h-9 w-auto" withDescriptor={false} />
          </Link>
          <LanguageSwitcher tone="light" />
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-6 py-12">
        <span className="inline-block rounded-full bg-electric/10 px-3 py-1 text-xs font-semibold text-brand-blue">
          {t("common.descriptor")}
        </span>
        <h1 className="mt-4 text-3xl font-bold text-navy sm:text-4xl">
          {t("subscribe.title")}
        </h1>
        <p className="mt-3 text-lg text-slate-600">{t("subscribe.description")}</p>

        {/* Payment details card */}
        <div className="mt-8 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_20px_60px_rgba(16,29,53,0.08)]">
          <div className="bg-navy px-6 py-5">
            <p className="text-sm font-medium text-white/60">{t("subscribe.instructions")}</p>
            <p className="mt-1 text-xl font-bold text-white">{t("subscribe.amountLabel")}</p>
            <p className="mt-1 text-3xl font-bold text-electric">
              {settings.amount} <span className="text-xl">{settings.currency}</span>
            </p>
          </div>
          <div className="px-6 py-5">
            <p className="text-sm font-medium text-slate-500">{t("subscribe.destinationLabel")}</p>
            <p
              dir="ltr"
              className="mt-2 rounded-lg bg-light-bg px-4 py-3 text-center font-mono text-lg font-semibold tracking-wide text-navy"
            >
              {settings.destination}
            </p>
          </div>
        </div>

        {/* Steps */}
        <ol className="mt-8 grid gap-4 sm:grid-cols-3">
          {steps.map((step, index) => (
            <li key={step.key} className="rounded-xl border border-slate-200 bg-white p-5">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-electric/10 text-lg">
                {step.icon}
              </span>
              <p className="mt-3 text-xs font-semibold text-electric">0{index + 1}</p>
              <p className="mt-1 text-sm font-semibold text-navy">{t(`subscribe.${step.key}`)}</p>
            </li>
          ))}
        </ol>

        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <Link
            href="/subscribe/form"
            className="flex-1 rounded-lg bg-electric px-6 py-3.5 text-center text-sm font-semibold text-white shadow-[0_10px_24px_rgba(69,165,255,0.35)] transition hover:bg-brand-blue"
          >
            {t("subscribe.submitDetails")}
          </Link>
          <Link
            href="/login"
            className="flex-1 rounded-lg border border-slate-200 bg-white px-6 py-3.5 text-center text-sm font-semibold text-navy transition hover:border-electric hover:text-brand-blue"
          >
            {t("subscribe.backToLogin")}
          </Link>
        </div>

        <p className="mt-6 rounded-lg border border-slate-200 bg-white px-4 py-3 text-xs leading-5 text-slate-500">
          ℹ️ {t("pending.body")}
        </p>
      </main>
    </div>
  );
}
