import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { PaymentStatus } from "@/components/subscribe/PaymentStatus";

export const metadata: Metadata = {
  title: "Payment Status — Track Leads",
};

export default async function PendingPage({
  searchParams,
}: {
  searchParams: Promise<{ ref?: string }>;
}) {
  const { ref } = await searchParams;

  let status: string | null = null;
  if (ref) {
    try {
      const payment = await prisma.payment.findUnique({
        where: { transactionRef: ref },
        select: { status: true },
      });
      status = payment?.status ?? null;
    } catch {
      status = null;
    }
  }

  return <PaymentStatus refCode={ref ?? ""} status={status} />;
}
