/** Shared lead domain constants — the built-in (system) master data.
 *
 * These values are seeded into the LeadStatus / LeadSource tables; at runtime
 * the app reads the tables (admins can add/merge/deactivate values). The
 * constants below remain as fallbacks when a table is empty.
 */

export const LEAD_STATUSES = [
  "NEW",
  "CONTACTED",
  "QUALIFIED",
  "PROPOSAL",
  "WON",
  "LOST",
] as const;
export type LeadStatus = (typeof LEAD_STATUSES)[number];

export const LEAD_SOURCES = ["manual", "website", "referral", "social", "ads"] as const;
export type LeadSource = (typeof LEAD_SOURCES)[number];

export type DropdownValue = {
  key: string;
  labelEn: string;
  labelAr: string;
  color?: string;
  sortOrder: number;
  active: boolean;
  system: boolean;
  leadCount?: number;
};

/** System statuses — kept in sync with messages/en.json + ar.json. */
export const DEFAULT_STATUSES: DropdownValue[] = [
  { key: "NEW", labelEn: "New", labelAr: "جديد", color: "blue", sortOrder: 10, active: true, system: true },
  { key: "CONTACTED", labelEn: "Contacted", labelAr: "تم التواصل", color: "sky", sortOrder: 20, active: true, system: true },
  { key: "QUALIFIED", labelEn: "Qualified", labelAr: "مؤهل", color: "violet", sortOrder: 30, active: true, system: true },
  { key: "PROPOSAL", labelEn: "Proposal", labelAr: "عرض سعر", color: "amber", sortOrder: 40, active: true, system: true },
  { key: "WON", labelEn: "Won", labelAr: "مكسوب", color: "emerald", sortOrder: 50, active: true, system: true },
  { key: "LOST", labelEn: "Lost", labelAr: "مفقود", color: "red", sortOrder: 60, active: true, system: true },
];

/** System sources — kept in sync with messages/en.json + ar.json. */
export const DEFAULT_SOURCES: DropdownValue[] = [
  { key: "manual", labelEn: "Manual", labelAr: "يدوي", sortOrder: 10, active: true, system: true },
  { key: "website", labelEn: "Website", labelAr: "الموقع", sortOrder: 20, active: true, system: true },
  { key: "referral", labelEn: "Referral", labelAr: "ترشيح", sortOrder: 30, active: true, system: true },
  { key: "social", labelEn: "Social", labelAr: "سوشيال ميديا", sortOrder: 40, active: true, system: true },
  { key: "ads", labelEn: "Ads", labelAr: "إعلانات", sortOrder: 50, active: true, system: true },
];

/** Chip color tokens → tailwind classes (used by status chips everywhere). */
export const STATUS_COLORS: Record<string, string> = {
  blue: "bg-blue-50 text-blue-600",
  sky: "bg-sky-50 text-sky-600",
  violet: "bg-violet-50 text-violet-600",
  amber: "bg-amber-50 text-amber-600",
  emerald: "bg-emerald-50 text-emerald-600",
  red: "bg-red-50 text-red-600",
  slate: "bg-slate-100 text-slate-500",
  navy: "bg-navy text-white",
  electric: "bg-electric/10 text-brand-blue",
};

export function isLeadStatus(value: unknown): value is LeadStatus {
  return typeof value === "string" && (LEAD_STATUSES as readonly string[]).includes(value);
}

export function isLeadSource(value: unknown): value is LeadSource {
  return typeof value === "string" && (LEAD_SOURCES as readonly string[]).includes(value);
}
