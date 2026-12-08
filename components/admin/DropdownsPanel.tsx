"use client";

import { useRouter } from "next/navigation";
import { useState, type ChangeEvent, type FormEvent } from "react";
import { useTranslation } from "@/lib/i18n/provider";
import { STATUS_COLORS, type DropdownValue } from "@/lib/leads";

type ListName = "status" | "source";

const COLOR_TOKENS = Object.keys(STATUS_COLORS);

function AddRow({
  list,
  onDone,
}: {
  list: ListName;
  onDone: (msg: string) => void;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [labelEn, setLabelEn] = useState("");
  const [labelAr, setLabelAr] = useState("");
  const [color, setColor] = useState("slate");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const inputClass =
    "w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-navy outline-none transition placeholder:text-slate-400 focus:border-electric focus:ring-2 focus:ring-electric/20";

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (!labelEn.trim() || !labelAr.trim()) {
      setError("dropdowns.errRequired");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/dropdowns/${list}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          labelEn: labelEn.trim(),
          labelAr: labelAr.trim(),
          ...(list === "status" ? { color } : {}),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error === "keyTaken" ? "dropdowns.errKeyTaken" : "dropdowns.errGeneric");
        return;
      }
      setLabelEn("");
      setLabelAr("");
      setOpen(false);
      onDone("dropdowns.created");
    } catch {
      setError("dropdowns.errGeneric");
    } finally {
      setBusy(false);
    }
  }

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-600 transition hover:border-electric hover:text-brand-blue"
      >
        + {t("dropdowns.addValue")}
      </button>
    );
  }

  return (
    <form onSubmit={submit} className="flex flex-wrap items-end gap-2 rounded-xl border border-slate-200 bg-white p-3">
      <div className="min-w-40 flex-1">
        <label className="mb-1 block text-[11px] font-medium text-slate-500">
          {t("dropdowns.labelEn")} *
        </label>
        <input value={labelEn} onChange={(e: ChangeEvent<HTMLInputElement>) => setLabelEn(e.target.value)} className={inputClass} />
      </div>
      <div className="min-w-40 flex-1">
        <label className="mb-1 block text-[11px] font-medium text-slate-500">
          {t("dropdowns.labelAr")} *
        </label>
        <input value={labelAr} onChange={(e: ChangeEvent<HTMLInputElement>) => setLabelAr(e.target.value)} dir="rtl" className={inputClass} />
      </div>
      {list === "status" && (
        <div>
          <label className="mb-1 block text-[11px] font-medium text-slate-500">
            {t("dropdowns.color")}
          </label>
          <select value={color} onChange={(e: ChangeEvent<HTMLSelectElement>) => setColor(e.target.value)} className={inputClass}>
            {COLOR_TOKENS.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
      )}
      <button
        type="submit"
        disabled={busy}
        className="rounded-lg bg-electric px-4 py-2 text-xs font-semibold text-white transition hover:bg-brand-blue disabled:opacity-60"
      >
        {busy ? t("leads.saving") : t("dropdowns.add")}
      </button>
      <button
        type="button"
        onClick={() => {
          setOpen(false);
          setError(null);
        }}
        className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 transition hover:border-electric"
      >
        {t("leads.cancel")}
      </button>
      {error && <p className="w-full text-xs text-red-600">{t(error)}</p>}
    </form>
  );
}

function ListEditor({
  list,
  values,
  onDone,
}: {
  list: ListName;
  values: DropdownValue[];
  onDone: (msg: string) => void;
}) {
  const { t, locale } = useTranslation();
  const router = useRouter();

  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState<Partial<DropdownValue>>({});
  const [merging, setMerging] = useState<string | null>(null);
  const [mergeTarget, setMergeTarget] = useState("");
  const [confirming, setConfirming] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const inputClass =
    "w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-navy outline-none transition focus:border-electric focus:ring-2 focus:ring-electric/20";

  const label = (v: DropdownValue) => (locale === "ar" ? v.labelAr : v.labelEn);

  function startEdit(v: DropdownValue) {
    setEditing(v.key);
    setDraft({ labelEn: v.labelEn, labelAr: v.labelAr, color: v.color, sortOrder: v.sortOrder, active: v.active });
    setMerging(null);
    setConfirming(null);
    setError(null);
  }

  async function saveEdit(key: string) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/dropdowns/${list}/${encodeURIComponent(key)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(draft),
      });
      if (!res.ok) {
        setError("dropdowns.errGeneric");
        return;
      }
      setEditing(null);
      router.refresh();
      onDone("dropdowns.updated");
    } catch {
      setError("dropdowns.errGeneric");
    } finally {
      setBusy(false);
    }
  }

  async function doMerge(key: string) {
    if (!mergeTarget) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/dropdowns/${list}/${encodeURIComponent(key)}/merge`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetKey: mergeTarget }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(
          data.error === "sameTarget" || data.error === "targetInactive"
            ? "dropdowns.errMergeTarget"
            : "dropdowns.errGeneric",
        );
        return;
      }
      setMerging(null);
      setMergeTarget("");
      router.refresh();
      onDone("dropdowns.merged");
    } catch {
      setError("dropdowns.errGeneric");
    } finally {
      setBusy(false);
    }
  }

  async function doDelete(key: string) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/dropdowns/${list}/${encodeURIComponent(key)}`, {
        method: "DELETE",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(
          data.error === "inUse"
            ? "dropdowns.errInUse"
            : data.error === "system"
              ? "dropdowns.errSystem"
              : "dropdowns.errGeneric",
        );
        setConfirming(null);
        return;
      }
      setConfirming(null);
      router.refresh();
      onDone("dropdowns.deleted");
    } catch {
      setError("dropdowns.errGeneric");
    } finally {
      setBusy(false);
    }
  }

  const mergeOptions = values.filter((v) => v.active);

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_16px_50px_rgba(16,29,53,0.06)]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-bold text-navy">
          {list === "status" ? t("dropdowns.statusList") : t("dropdowns.sourceList")}
          <span className="ms-2 text-xs font-medium text-slate-400">({values.length})</span>
        </h2>
        <AddRow list={list} onDone={onDone} />
      </div>

      {error && (
        <p className="mt-3 rounded-lg border border-red-100 bg-red-50 px-3 py-2 text-xs text-red-600">
          {t(error)}
          {error === "dropdowns.errInUse" ? ` — ${t("dropdowns.mergeHint")}` : ""}
        </p>
      )}

      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[720px] text-sm">
          <thead>
            <tr className="border-b border-slate-100 text-xs font-semibold uppercase tracking-wide text-slate-400">
              <th className="px-3 py-2 text-start">{t("dropdowns.key")}</th>
              <th className="px-3 py-2 text-start">{t("dropdowns.labelEn")}</th>
              <th className="px-3 py-2 text-start">{t("dropdowns.labelAr")}</th>
              {list === "status" && <th className="px-3 py-2 text-start">{t("dropdowns.color")}</th>}
              <th className="px-3 py-2 text-start">{t("dropdowns.order")}</th>
              <th className="px-3 py-2 text-start">{t("dropdowns.leads")}</th>
              <th className="px-3 py-2 text-end">{t("dropdowns.colActions")}</th>
            </tr>
          </thead>
          <tbody>
            {values.length === 0 && (
              <tr>
                <td colSpan={7} className="px-3 py-10 text-center text-sm text-slate-400">
                  {t("dropdowns.empty")}
                </td>
              </tr>
            )}
            {values.map((v) => {
              const isEditing = editing === v.key;
              const isMerging = merging === v.key;
              const isConfirming = confirming === v.key;
              return (
                <tr key={v.key} className="border-b border-slate-50 last:border-0 align-top">
                  <td className="px-3 py-2.5">
                    <code className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-600">
                      {v.key}
                    </code>
                    {v.system && (
                      <span className="ms-1.5 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-500">
                        {t("dropdowns.system")}
                      </span>
                    )}
                    {!v.active && (
                      <span className="ms-1.5 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-600">
                        {t("dropdowns.retired")}
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-2.5">
                    {isEditing ? (
                      <input
                        value={draft.labelEn ?? ""}
                        onChange={(e: ChangeEvent<HTMLInputElement>) => setDraft((d) => ({ ...d, labelEn: e.target.value }))}
                        className={inputClass}
                      />
                    ) : (
                      <span className="text-xs font-semibold text-navy">{v.labelEn}</span>
                    )}
                  </td>
                  <td className="px-3 py-2.5">
                    {isEditing ? (
                      <input
                        value={draft.labelAr ?? ""}
                        dir="rtl"
                        onChange={(e: ChangeEvent<HTMLInputElement>) => setDraft((d) => ({ ...d, labelAr: e.target.value }))}
                        className={inputClass}
                      />
                    ) : (
                      <span className="text-xs text-slate-600">{v.labelAr}</span>
                    )}
                  </td>
                  {list === "status" && (
                    <td className="px-3 py-2.5">
                      {isEditing ? (
                        <select
                          value={draft.color ?? "slate"}
                          onChange={(e: ChangeEvent<HTMLSelectElement>) => setDraft((d) => ({ ...d, color: e.target.value }))}
                          className={inputClass}
                        >
                          {COLOR_TOKENS.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <span
                          className={`inline-block rounded-full px-2.5 py-1 text-[11px] font-bold ${STATUS_COLORS[v.color ?? "slate"] ?? STATUS_COLORS.slate}`}
                        >
                          {label(v)}
                        </span>
                      )}
                    </td>
                  )}
                  <td className="px-3 py-2.5">
                    {isEditing ? (
                      <input
                        type="number"
                        value={draft.sortOrder ?? 0}
                        onChange={(e: ChangeEvent<HTMLInputElement>) => setDraft((d) => ({ ...d, sortOrder: Number(e.target.value) }))}
                        className={`${inputClass} w-20`}
                      />
                    ) : (
                      <span className="text-xs text-slate-500">{v.sortOrder}</span>
                    )}
                  </td>
                  <td className="px-3 py-2.5 text-xs font-semibold text-navy">{v.leadCount ?? 0}</td>
                  <td className="px-3 py-2.5">
                    <div className="flex flex-wrap justify-end gap-1.5">
                      {isEditing ? (
                        <>
                          <button
                            onClick={() => saveEdit(v.key)}
                            disabled={busy}
                            className="rounded-lg bg-electric px-3 py-1.5 text-[11px] font-semibold text-white transition hover:bg-brand-blue disabled:opacity-60"
                          >
                            {t("dropdowns.save")}
                          </button>
                          <button
                            onClick={() => setEditing(null)}
                            disabled={busy}
                            className="rounded-lg border border-slate-200 px-3 py-1.5 text-[11px] font-semibold text-slate-600"
                          >
                            {t("leads.cancel")}
                          </button>
                          <label className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
                            <input
                              type="checkbox"
                              checked={draft.active ?? v.active}
                              onChange={(e: ChangeEvent<HTMLInputElement>) => setDraft((d) => ({ ...d, active: e.target.checked }))}
                            />
                            {t("dropdowns.active")}
                          </label>
                        </>
                      ) : isMerging ? (
                        <>
                          <select
                            value={mergeTarget}
                            onChange={(e: ChangeEvent<HTMLSelectElement>) => setMergeTarget(e.target.value)}
                            className="w-40 rounded-lg border border-slate-200 px-2 py-1.5 text-[11px] outline-none"
                          >
                            <option value="">{t("dropdowns.mergeInto")}</option>
                            {mergeOptions
                              .filter((o) => o.key !== v.key)
                              .map((o) => (
                                <option key={o.key} value={o.key}>
                                  {label(o)}
                                </option>
                              ))}
                          </select>
                          <button
                            onClick={() => doMerge(v.key)}
                            disabled={busy || !mergeTarget}
                            className="rounded-lg bg-amber-500 px-3 py-1.5 text-[11px] font-semibold text-white transition hover:bg-amber-600 disabled:opacity-50"
                          >
                            {t("dropdowns.mergeConfirm")}
                          </button>
                          <button
                            onClick={() => {
                              setMerging(null);
                              setMergeTarget("");
                            }}
                            className="rounded-lg border border-slate-200 px-3 py-1.5 text-[11px] font-semibold text-slate-600"
                          >
                            {t("leads.cancel")}
                          </button>
                        </>
                      ) : isConfirming ? (
                        <>
                          <button
                            onClick={() => doDelete(v.key)}
                            disabled={busy}
                            className="rounded-lg bg-red-500 px-3 py-1.5 text-[11px] font-semibold text-white transition hover:bg-red-600 disabled:opacity-60"
                          >
                            {t("dropdowns.delete")}
                          </button>
                          <button
                            onClick={() => setConfirming(null)}
                            className="rounded-lg border border-slate-200 px-3 py-1.5 text-[11px] font-semibold text-slate-600"
                          >
                            {t("leads.cancel")}
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            onClick={() => startEdit(v)}
                            className="rounded-lg border border-slate-200 px-3 py-1.5 text-[11px] font-semibold text-slate-600 transition hover:border-electric hover:text-brand-blue"
                          >
                            {t("dropdowns.edit")}
                          </button>
                          <button
                            onClick={() => {
                              setMerging(v.key);
                              setConfirming(null);
                              setEditing(null);
                              setMergeTarget("");
                            }}
                            className="rounded-lg border border-amber-100 px-3 py-1.5 text-[11px] font-semibold text-amber-600 transition hover:bg-amber-50"
                          >
                            {t("dropdowns.merge")}
                          </button>
                          {!v.system && (
                            <button
                              onClick={() => {
                                setConfirming(v.key);
                                setMerging(null);
                                setEditing(null);
                              }}
                              className="rounded-lg border border-red-100 px-3 py-1.5 text-[11px] font-semibold text-red-500 transition hover:bg-red-50"
                            >
                              {t("dropdowns.delete")}
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export function DropdownsPanel({
  statuses,
  sources,
}: {
  statuses: DropdownValue[];
  sources: DropdownValue[];
}) {
  const { t } = useTranslation();
  const [flash, setFlash] = useState<string | null>(null);

  function done(msg: string) {
    setFlash(msg);
    window.setTimeout(() => setFlash(null), 3500);
  }

  return (
    <div className="bg-light-bg">
      <main className="mx-auto max-w-5xl px-6 py-8">
        <h1 className="text-2xl font-bold text-navy">{t("dropdowns.title")}</h1>
        <p className="mt-1 text-sm text-slate-500">{t("dropdowns.subtitle")}</p>

        {flash && (
          <div className="mt-4 rounded-lg border border-emerald-100 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
            {t(flash).replace("{count}", "")}
          </div>
        )}

        <div className="mt-6 grid gap-6">
          <ListEditor list="status" values={statuses} onDone={done} />
          <ListEditor list="source" values={sources} onDone={done} />
        </div>
      </main>
    </div>
  );
}
