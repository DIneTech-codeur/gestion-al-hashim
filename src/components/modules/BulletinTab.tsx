"use client";
import { useCallback, useEffect, useState } from "react";
import { apiFetch } from "@/lib/transport";
import { printBulletin } from "@/lib/bulletin-officiel";
import { fr, SUBJECTS, summary } from "@/lib/subjects";
import type { BootstrapPayload, Learner } from "@/lib/types";

type Row = { period: number; subject: string; mark: number };
type Info = { period: number; arabicName: string; memorisation: string };
type Saved = { rows: Row[]; info: Info[] };
const field = "w-full p-2.5 rounded-lg border border-slate-300";

export default function BulletinTab({ data, learner: l, notify }: { data: BootstrapPayload; learner: Learner; notify: (m: string, t?: "success" | "error") => void }) {
  const [saved, setSaved] = useState<Saved | null>(null);
  const [seals, setSeals] = useState<Record<string, string>>({});
  const [period, setPeriod] = useState(1);
  const [marks, setMarks] = useState<Record<string, string>>({});
  const [extra, setExtra] = useState({ arabicName: "", memorisation: "" });
  const [saving, setSaving] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const fill = (s: Saved, p: number) => {
    setConfirming(false);
    setMarks(Object.fromEntries(s.rows.filter((r) => r.period === p).map((r) => [r.subject, String(r.mark)])));
    const info = s.info.find((x) => x.period === p);
    setExtra({
      arabicName: info?.arabicName || s.info.find((x) => x.arabicName)?.arabicName || "",
      memorisation: info?.memorisation || "",
    });
  };

  const load = useCallback(async (p: number) => {
    const res = await apiFetch(`/api/marks?learnerId=${l.id}`);
    if (!res.ok) return notify("Bulletin indisponible.", "error");
    const s: Saved = await res.json();
    setSaved(s);
    fill(s, p);
  }, [l.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { void load(1); }, [load]); // eslint-disable-line react-hooks/set-state-in-effect
  useEffect(() => {
    if (data.user.role === "ADMIN") void apiFetch("/api/seals").then(async (res) => { if (res.ok) setSeals(await res.json()); });
  }, [data.user.role]);

  async function save() {
    setSaving(true);
    const res = await apiFetch("/api/marks", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ learnerId: l.id, period, marks, ...extra }) });
    setSaving(false);
    if (!res.ok) return notify((await res.json()).error || "Refusé.", "error");
    notify("Notes enregistrées.", "success");
    await load(period);
  }

  const rows = (saved?.rows || []).filter((r) => r.period === period);
  const result = summary(rows);

  // On n'imprime que ce qui est enregistré.
  const dirty = SUBJECTS.some((s) => {
    const typed = (marks[s.name] || "").trim().replace(",", ".");
    const stored = rows.find((r) => r.subject === s.name)?.mark;
    return typed ? Number(typed) !== stored : stored !== undefined;
  });

  function print() {
    const ok = printBulletin({ year: data.settings.academicYear, period, lastName: l.lastName, firstName: l.firstName, ...extra, rows, seals });
    if (!ok) notify("Autorisez les fenêtres pop-up pour imprimer.", "error");
  }

  return (
    <div className="space-y-3">
      <select aria-label="Semestre" className={field} value={period} onChange={(e) => { const p = Number(e.target.value); setPeriod(p); if (saved) fill(saved, p); }}>
        <option value={1}>Semestre 1</option>
        <option value={2}>Semestre 2</option>
      </select>
      <input aria-label="Nom en arabe" dir="rtl" lang="ar" placeholder="الاسم بالعربية" className={field} value={extra.arabicName} onChange={(e) => setExtra({ ...extra, arabicName: e.target.value })} />
      <input aria-label="Niveau de mémorisation" dir="auto" placeholder="Niveau de mémorisation (ex. سورة فصلت)" className={field} value={extra.memorisation} onChange={(e) => setExtra({ ...extra, memorisation: e.target.value })} />
      <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl">
        {SUBJECTS.map((s) => (
          <label key={s.name} className="flex items-center justify-between gap-2 px-3 py-1.5">
            <span>{s.name} <span className="text-slate-400" lang="ar">{s.ar}</span></span>
            <input inputMode="decimal" placeholder="/20" className="w-16 p-1.5 rounded border border-slate-300 text-center" value={marks[s.name] || ""} onChange={(e) => { setConfirming(false); setMarks({ ...marks, [s.name]: e.target.value }); }} />
          </label>
        ))}
      </div>
      <p className="font-bold">{result ? `${fr(result.total)} / ${result.max} - ${fr(result.percent)} % - ${result.mention}` : "Saisissez les notes de l'élève puis enregistrez."}</p>
      <button type="button" disabled={saving || !saved} onClick={() => void save()} className="w-full py-2.5 rounded-xl bg-emerald-800 text-white font-bold disabled:opacity-50 cursor-pointer">Enregistrer</button>
      {confirming && result ? (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 space-y-2">
          <p className="font-bold">{result.count} matière(s) sur ce bulletin. Il n&apos;en manque aucune ?</p>
          <p>{SUBJECTS.filter((s) => rows.some((r) => r.subject === s.name)).map((s) => s.name).join(", ")}</p>
          <button type="button" onClick={print} className="w-full py-2.5 rounded-xl bg-emerald-800 text-white font-bold cursor-pointer">Confirmer et imprimer</button>
        </div>
      ) : (
        <button type="button" disabled={!result || dirty} onClick={() => setConfirming(true)} className="w-full py-2.5 rounded-xl border border-slate-300 font-bold disabled:opacity-50 cursor-pointer">Imprimer le bulletin / PDF</button>
      )}
      {result && dirty && <p className="text-xs text-rose-700">Enregistrez vos changements avant d&apos;imprimer.</p>}
      {data.user.role !== "ADMIN" && <p className="text-xs text-slate-500">Seul l&apos;administrateur imprime avec signature et cachets.</p>}
    </div>
  );
}
