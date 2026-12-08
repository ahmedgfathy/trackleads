import type { ReactNode } from "react";
import Link from "next/link";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { Logo } from "@/components/Logo";

/**
 * Shared shell for the subscription flow (/subscribe, /subscribe/form,
 * /subscribe/pending) — one header that stays mounted while moving
 * between the steps, exactly like the app navbar.
 */
export default function SubscribeLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-light-bg">
      <header className="border-b border-slate-200/70 bg-white/70 backdrop-blur">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-6 py-4">
          <Link href="/login">
            <Logo variant="horizontal" className="h-9 w-auto" withDescriptor={false} />
          </Link>
          <LanguageSwitcher tone="light" />
        </div>
      </header>
      {children}
    </div>
  );
}
