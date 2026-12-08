import "server-only";
import { prisma } from "@/lib/prisma";
import { DEFAULT_SOURCES, DEFAULT_STATUSES, type DropdownValue } from "@/lib/leads";

/** Which dropdown list: lead statuses or lead sources. */
export type ListName = "status" | "source";

export function isList(value: unknown): value is ListName {
  return value === "status" || value === "source";
}

/** Prisma model + lead column for each list. */
export const LISTS = {
  status: { model: "leadStatus", leadField: "status" },
  source: { model: "leadSource", leadField: "source" },
} as const;

function mapRow(row: {
  key: string;
  labelEn: string;
  labelAr: string;
  color?: string | null;
  sortOrder: number;
  active: boolean;
  system: boolean;
}): DropdownValue {
  return {
    key: row.key,
    labelEn: row.labelEn,
    labelAr: row.labelAr,
    ...(row.color ? { color: row.color } : {}),
    sortOrder: row.sortOrder,
    active: row.active,
    system: row.system,
  };
}

/**
 * Load a dropdown list ordered for display.
 * `all = true` also returns inactive values (management view) plus lead counts.
 * Falls back to the built-in values when the table has not been seeded yet.
 */
export async function loadList(list: ListName, all = false): Promise<DropdownValue[]> {
  if (list === "status") {
    const rows = await prisma.leadStatus.findMany({
      where: all ? {} : { active: true },
      orderBy: { sortOrder: "asc" },
    });
    if (rows.length === 0) {
      return DEFAULT_STATUSES.filter((s) => all || s.active).map((s) => ({ ...s }));
    }
    const values = rows.map(mapRow);
    if (all) {
      const counts = await prisma.lead.groupBy({ by: ["status"], _count: { _all: true } });
      const byKey = new Map(counts.map((c) => [c.status, c._count._all]));
      for (const v of values) v.leadCount = byKey.get(v.key) ?? 0;
    }
    return values;
  }

  const rows = await prisma.leadSource.findMany({
    where: all ? {} : { active: true },
    orderBy: { sortOrder: "asc" },
  });
  if (rows.length === 0) {
    return DEFAULT_SOURCES.filter((s) => all || s.active).map((s) => ({ ...s }));
  }
  const values = rows.map(mapRow);
  if (all) {
    const counts = await prisma.lead.groupBy({ by: ["source"], _count: { _all: true } });
    const byKey = new Map(counts.map((c) => [c.source, c._count._all]));
    for (const v of values) v.leadCount = byKey.get(v.key) ?? 0;
  }
  return values;
}

/** Is this value usable on a lead (exists + active)? Falls back to the
 *  built-in values when the master tables have not been seeded yet. */
export async function isUsableValue(list: ListName, key: string): Promise<boolean> {
  if (list === "status") {
    const row = await prisma.leadStatus.findUnique({ where: { key } });
    if (row) return row.active;
    return DEFAULT_STATUSES.some((s) => s.key === key && s.active);
  }
  const row = await prisma.leadSource.findUnique({ where: { key } });
  if (row) return row.active;
  return DEFAULT_SOURCES.some((s) => s.key === key && s.active);
}

/** Keys currently in use by leads (for merge/delete decisions). */
export async function countLeadsUsing(list: ListName, key: string): Promise<number> {
  return prisma.lead.count({ where: list === "status" ? { status: key } : { source: key } });
}

/** Move every lead using `from` onto `to`. Returns how many moved. */
export async function reassignLeads(list: ListName, from: string, to: string): Promise<number> {
  const result = await prisma.lead.updateMany({
    where: list === "status" ? { status: from } : { source: from },
    data: list === "status" ? { status: to } : { source: to },
  });
  return result.count;
}

/** Turn a label into a stable key (STATUS → UPPERCASE, source → lowercase). */
export function slugKey(list: ListName, label: string): string {
  const base = label
    .trim()
    .replace(/[^A-Za-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 28);
  return list === "status" ? base.toUpperCase() : base.toLowerCase();
}

export const KEY_RE = /^[A-Za-z0-9][A-Za-z0-9_-]{1,31}$/;

export type DropdownRow = {
  key: string;
  labelEn: string;
  labelAr: string;
  color?: string | null;
  sortOrder: number;
  active: boolean;
  system: boolean;
};

/**
 * Narrow structural view over the LeadStatus / LeadSource delegates so both
 * models can be used interchangeably — their Prisma generics don't unify when
 * called through a union type.
 */
export type DropdownModel = {
  findUnique(args: { where: { key: string } }): Promise<DropdownRow | null>;
  update(args: {
    where: { key: string };
    data: Record<string, unknown>;
  }): Promise<unknown>;
  delete(args: { where: { key: string } }): Promise<unknown>;
};

export function modelFor(list: ListName): DropdownModel {
  return (list === "status"
    ? prisma.leadStatus
    : prisma.leadSource) as unknown as DropdownModel;
}
