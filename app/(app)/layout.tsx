import type { ReactNode } from "react";
import { requireUser } from "@/lib/auth/guards";
import { AppHeader } from "@/components/app/AppHeader";

/**
 * Shared shell for every signed-in app route (/dashboard, /leads, /admin/*).
 *
 * Because all these routes share this layout, Next.js keeps it — and the
 * navbar inside it — mounted across navigations. Only the page content
 * swaps, so the bar never changes, jumps or re-mounts on tab clicks.
 */
export default async function AppLayout({ children }: { children: ReactNode }) {
  const session = await requireUser();

  return (
    <div className="min-h-screen bg-light-bg">
      <AppHeader
        name={session.name}
        role={session.role}
        isAdmin={session.role === "ADMIN"}
      />
      {children}
    </div>
  );
}
