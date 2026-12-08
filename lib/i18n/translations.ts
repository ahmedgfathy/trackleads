import en from "../../messages/en.json";
import ar from "../../messages/ar.json";

export const dictionaries = { en, ar } as const;

export type Locale = keyof typeof dictionaries;
export const DEFAULT_LOCALE: Locale = "en";
export const LOCALES: Locale[] = ["en", "ar"];
export const STORAGE_KEY = "tl-lang";

export function getDictionary(locale: Locale) {
  return dictionaries[locale] ?? dictionaries.en;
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
  return typeof value === "string" ? value : key;
}
