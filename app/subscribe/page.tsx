import type { Metadata } from "next";
import { getSettings } from "@/lib/settings";
import { SubscribeIntro } from "@/components/subscribe/SubscribeIntro";

export const metadata: Metadata = {
  title: "Start Your Subscription — Track Leads",
};

// Settings (price, InstaPay destination) are admin-configurable at runtime
export const dynamic = "force-dynamic";

export default async function SubscribePage() {
  const settings = await getSettings();
  return <SubscribeIntro settings={settings} />;
}
