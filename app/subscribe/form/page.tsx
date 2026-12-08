import type { Metadata } from "next";
import { PaymentForm } from "@/components/subscribe/PaymentForm";

export const metadata: Metadata = {
  title: "Submit Payment Details — Track Leads",
};

export default function SubscribeFormPage() {
  return <PaymentForm />;
}
