import en from "../../messages/en.json";

export type Dictionary = typeof en;

export const enDictionary = en as Dictionary;

/**
 * The Arabic dictionary (~14 KB) is code-split: it only enters the bundle
 * when the user actually switches to Arabic. Until then English is served
 * from the always-present default.
 */
let arDictionary: Dictionary | null = null;

export async function loadArDictionary(): Promise<Dictionary> {
  if (!arDictionary) {
    const mod = await import("../../messages/ar.json");
    arDictionary = (mod.default ?? mod) as Dictionary;
  }
  return arDictionary;
}

export function isArLoaded(): boolean {
  return arDictionary !== null;
}

export type Locale = "en" | "ar";
export const DEFAULT_LOCALE: Locale = "en";
export const LOCALES: Locale[] = ["en", "ar"];
export const STORAGE_KEY = "tl-lang";

export function getDictionary(locale: Locale): Dictionary {
  if (locale === "ar" && arDictionary) return arDictionary;
  return enDictionary;
}

function lookup(obj: unknown, key: string): unknown {
  return key.split(".").reduce<unknown>((cur, part) => {
    if (cur && typeof cur === "object" && part in cur) {
      return (cur as Record<string, unknown>)[part];
    }
    return undefined;
  }, obj);
}

export function translate(locale: Locale, key: string): string {
  const value = lookup(getDictionary(locale), key);
  if (typeof value === "string") return value;
  // Fall back to English before the Arabic chunk has loaded.
  if (locale === "ar") {
    const fallback = lookup(enDictionary, key);
    if (typeof fallback === "string") return fallback;
  }
  return key;
}
