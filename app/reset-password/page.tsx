import type { Metadata } from "next";
import { ResetForm } from "@/components/login/ResetForm";

export const metadata: Metadata = {
  title: "Reset Password — Track Leads",
};

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;
  return <ResetForm token={token ?? ""} />;
}
