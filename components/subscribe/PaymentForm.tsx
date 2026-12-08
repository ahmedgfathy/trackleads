"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { Logo } from "@/components/Logo";
import { useTranslation } from "@/lib/i18n/provider";

const MAX_SIZE = 5 * 1024 * 1024;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^\+?[0-9\s-]{7,15}$/;

export function PaymentForm() {
  const { t } = useTranslation();
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [transactionRef, setTransactionRef] = useState("");
  const [receipt, setReceipt] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const SERVER_ERRORS: Record<string, string> = {
    required: "paymentForm.errRequired",
    email: "paymentForm.errEmail",
    phone: "paymentForm.errPhone",
    password: "paymentForm.errPassword",
    fileLarge: "paymentForm.errFileLarge",
    fileType: "paymentForm.errFileType",
    duplicate: "paymentForm.errDuplicate",
    emailTaken: "paymentForm.errEmailTaken",
  };

  function onFileChange(e: ChangeEvent<HTMLInputElement>) {
    setError(null);
    const file = e.target.files?.[0] ?? null;
    if (!file) {
      setReceipt(null);
      return;
    }
    if (file.size > MAX_SIZE) {
      setError("paymentForm.errFileLarge");
      e.target.value = "";
      return;
    }
    if (!["image/png", "image/jpeg"].includes(file.type)) {
      setError("paymentForm.errFileType");
      e.target.value = "";
      return;
    }
    setReceipt(file);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError(null);

    if (!fullName || !email || !phone || !password || !confirm || !transactionRef || !receipt) {
      setError("paymentForm.errRequired");
      return;
    }
    if (!EMAIL_RE.test(email)) {
      setError("paymentForm.errEmail");
      return;
    }
    if (!PHONE_RE.test(phone)) {
      setError("paymentForm.errPhone");
      return;
    }
    if (password.length < 8) {
      setError("paymentForm.errPassword");
      return;
    }
    if (password !== confirm) {
      setError("paymentForm.errMismatch");
      return;
    }

    setLoading(true);
    try {
      const form = new FormData();
      form.set("fullName", fullName);
      form.set("email", email);
      form.set("phone", phone);
      form.set("password", password);
      form.set("transactionRef", transactionRef);
      form.set("receipt", receipt);

      const res = await fetch("/api/subscribe", { method: "POST", body: form });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(SERVER_ERRORS[data.error] ?? "common.genericError");
        return;
      }
      router.push(`/subscribe/pending?ref=${encodeURIComponent(data.ref)}`);
    } catch {
      setError("common.genericError");
    } finally {
      setLoading(false);
    }
  }

  const inputClass =
    "w-full rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm text-navy outline-none transition placeholder:text-slate-400 focus:border-electric focus:ring-2 focus:ring-electric/20";

  return (
    <div className="min-h-screen bg-light-bg">
      <header className="border-b border-slate-200/70 bg-white/70 backdrop-blur">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-6 py-4">
          <Link href="/subscribe">
            <Logo variant="horizontal" className="h-9 w-auto" withDescriptor={false} />
          </Link>
          <LanguageSwitcher tone="light" />
        </div>
      </header>

      <main className="mx-auto max-w-xl px-6 py-10">
        <h1 className="text-2xl font-bold text-navy">{t("paymentForm.title")}</h1>
        <p className="mt-1 text-sm text-slate-500">{t("subscribe.description")}</p>

        <form onSubmit={submit} className="mt-6 space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-[0_20px_60px_rgba(16,29,53,0.08)] sm:p-7">
          <div>
            <label htmlFor="fullName" className="mb-1.5 block text-sm font-medium text-navy/80">
              {t("paymentForm.fullName")} *
            </label>
            <input id="fullName" required value={fullName} onChange={(e) => setFullName(e.target.value)} className={inputClass} />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="pay-email" className="mb-1.5 block text-sm font-medium text-navy/80">
                {t("paymentForm.email")} *
              </label>
              <input id="pay-email" type="email" required dir="ltr" value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label htmlFor="phone" className="mb-1.5 block text-sm font-medium text-navy/80">
                {t("paymentForm.phone")} *
              </label>
              <input id="phone" type="tel" required dir="ltr" placeholder="+201..." value={phone} onChange={(e) => setPhone(e.target.value)} className={inputClass} />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="new-password" className="mb-1.5 block text-sm font-medium text-navy/80">
                {t("paymentForm.createPassword")} *
              </label>
              <input id="new-password" type="password" autoComplete="new-password" required dir="ltr" value={password} onChange={(e) => setPassword(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label htmlFor="confirm-new-password" className="mb-1.5 block text-sm font-medium text-navy/80">
                {t("paymentForm.confirmPassword")} *
              </label>
              <input id="confirm-new-password" type="password" autoComplete="new-password" required dir="ltr" value={confirm} onChange={(e) => setConfirm(e.target.value)} className={inputClass} />
            </div>
          </div>

          <div>
            <label htmlFor="transactionRef" className="mb-1.5 block text-sm font-medium text-navy/80">
              {t("paymentForm.transactionRef")} *
            </label>
            <input id="transactionRef" required dir="ltr" placeholder="e.g. IG123456789" value={transactionRef} onChange={(e) => setTransactionRef(e.target.value)} className={inputClass} />
          </div>

          <div>
            <span className="mb-1.5 block text-sm font-medium text-navy/80">
              {t("paymentForm.receipt")} *
            </span>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex w-full flex-col items-center gap-1 rounded-lg border-2 border-dashed border-slate-200 bg-light-bg px-4 py-6 text-center transition hover:border-electric"
            >
              <span className="text-2xl">🧾</span>
              <span className="text-sm font-medium text-navy">
                {receipt ? receipt.name : t("paymentForm.receipt")}
              </span>
              <span className="text-xs text-slate-400">{t("paymentForm.receiptHint")}</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg"
              className="hidden"
              onChange={onFileChange}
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
            className="w-full rounded-lg bg-electric px-4 py-3.5 text-sm font-semibold text-white shadow-[0_10px_24px_rgba(69,165,255,0.35)] transition hover:bg-brand-blue disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? t("paymentForm.submitting") : t("paymentForm.submit")}
          </button>

          <p className="text-center text-xs leading-5 text-slate-400">
            🔒 {t("paymentForm.securityNote")}
          </p>
        </form>

        <p className="mt-6 text-center text-sm">
          <Link href="/login" className="font-medium text-brand-blue transition hover:text-electric">
            {t("subscribe.backToLogin")}
          </Link>
        </p>
      </main>
    </div>
  );
}
