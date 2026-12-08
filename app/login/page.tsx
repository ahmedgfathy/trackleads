import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoginScreen } from "@/components/login/LoginScreen";
import { getSession } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "Sign In — Track Leads",
};

export default async function LoginPage() {
  const session = await getSession();
  if (session && session.status === "ACTIVE") {
    redirect(session.role === "ADMIN" ? "/admin" : "/dashboard");
  }
  return <LoginScreen />;
}
