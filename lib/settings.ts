import "server-only";
import { prisma } from "@/lib/prisma";

export type Settings = {
  destination: string;
  amount: string;
  currency: string;
};

export const DEFAULT_SETTINGS: Settings = {
  destination: "REPLACE_WITH_OFFICIAL_INSTAPAY_ID",
  amount: "299",
  currency: "EGP",
};

export async function getSettings(): Promise<Settings> {
  try {
    const rows = await prisma.setting.findMany({
      where: { key: { in: ["instapay_destination", "price_amount", "price_currency"] } },
    });
    const map = Object.fromEntries(rows.map((r) => [r.key, r.value]));
    return {
      destination: map.instapay_destination ?? DEFAULT_SETTINGS.destination,
      amount: map.price_amount ?? DEFAULT_SETTINGS.amount,
      currency: map.price_currency ?? DEFAULT_SETTINGS.currency,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export async function saveSettings(settings: Settings) {
  const entries: Array<[string, string]> = [
    ["instapay_destination", settings.destination],
    ["price_amount", settings.amount],
    ["price_currency", settings.currency],
  ];
  for (const [key, value] of entries) {
    await prisma.setting.upsert({
      where: { key },
      update: { value },
      create: { key, value },
    });
  }
}
