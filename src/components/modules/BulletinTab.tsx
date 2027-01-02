"use client";
import { useCallback, useEffect, useState } from "react";
import { apiFetch } from "@/lib/transport";
import { printBulletin } from "@/lib/bulletin-officiel";
import { fr, KIND_LABELS, KINDS, mention, rankText, SUBJECTS, type Kind, type Report } from "@/lib/subjects";
import type { BootstrapPayload, Learner } from "@/lib/types";

type Info = { period: number; arabicName: string; memorisation: string };
type Saved = { report: Report; info: Info[] };
const field = "w-full p-2.5 rounded-lg border border-slate-300";

export default function BulletinTab({ data, learner: l, notify }: { data: BootstrapPayload; learner: Learner; notify: (m: string, t?: "success" | "error") => void }) {
  const [saved, setSaved] = useState<Saved | null>(null);
  const [seals, setSeals] = useState<Record<string, string>>({});
  const [period, setPeriod] = useState(1);
  const [kind, setKind] = useState<Kind>("I1");
  // Seules les cases modifiées sont gardées ici, clé "matière|évaluation".
  const [typed, setTyped] = useState<Record<string, string>>({});
  const [extra, setExtra] = useState({ arabicName: "", memorisation: "" });
  const [saving, setSaving] = useState(false);

  const fill = (s: Saved, p: number) => {
    setTyped({});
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
    const entries = Object.entries(typed).map(([key, mark]) => { const [subject, kind] = key.split("|"); return { learnerId: l.id, subject, kind, mark }; });
    const res = await apiFetch("/api/marks", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ learnerId: l.id, period, entries, ...extra }) });
    setSaving(false);
    if (!res.ok) return notify((await res.json()).error || "Refusé.", "error");
    notify("Enregistré.", "success");
    await load(period);
  }

  const report = saved?.report;
  const t = report?.periods[period];
  const dirty = Object.keys(typed).length > 0;
  const mine = data.user.role === "ENSEIGNANT"
    ? (data.staff.find((s) => s.id === data.user.staffId)?.specialty || "").split(",").map((x) => x.trim())
    : null;

  function print() {
    if (!report) return;
    const ok = printBulletin({ year: data.settings.academicYear, period, lastName: l.lastName, firstName: l.firstName, ...extra, report, seals });
    if (!ok) notify("Autorisez les fenêtres pop-up pour imprimer.", "error");
  }

  return (
    <div className="space-y-3">
      <select aria-label="Trimestre" className={field} value={period} onChange={(e) => { const p = Number(e.target.value); setPeriod(p); if (saved) fill(saved, p); }}>
        {[1, 2, 3].map((p) => <option key={p} value={p}>Trimestre {p}</option>)}
      </select>
      <select aria-label="Évaluation" className={field} value={kind} onChange={(e) => setKind(e.target.value as Kind)}>
        {KINDS.map((k) => <option key={k} value={k}>{KIND_LABELS[k]}</option>)}
      </select>

      <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl">
        {SUBJECTS.filter((s) => !mine || mine.includes(s.name)).map((s) => {
          const line = t?.lines.find((x) => x.subject === s.name);
          const key = `${s.name}|${kind}`;
          return (
            <label key={s.name} className="flex items-center justify-between gap-2 px-3 py-1.5">
              <span className="flex-1">{s.name} <span className="text-slate-400" lang="ar">{s.ar}</span></span>
              {line && line.average !== null && <span className="text-xs text-slate-500">moy. {fr(line.average)}</span>}
              <input inputMode="decimal" placeholder="/20" className="w-16 p-1.5 rounded border border-slate-300 text-center" value={typed[key] ?? line?.notes[kind] ?? ""} onChange={(e) => setTyped({ ...typed, [key]: e.target.value })} />
            </label>
          );
        })}
      </div>

      <input aria-label="Nom en arabe" dir="rtl" lang="ar" placeholder="الاسم بالعربية" className={field} value={extra.arabicName} onChange={(e) => setExtra({ ...extra, arabicName: e.target.value })} />
      <input aria-label="Niveau de mémorisation" dir="auto" placeholder="Niveau de mémorisation (ex. سورة فصلت)" className={field} value={extra.memorisation} onChange={(e) => setExtra({ ...extra, memorisation: e.target.value })} />

      <p className="font-bold">{t && t.average !== null ? `Moyenne ${fr(t.average)} / 20 - ${mention(t.average).label} - Rang : ${rankText(t.rank)}` : "Moyenne incomplète : il manque des notes."}</p>
      {period === 3 && report && report.annual.average !== null && <p className="font-bold">Annuelle {fr(report.annual.average)} / 20 - Rang : {rankText(report.annual.rank)}</p>}

      <button type="button" disabled={saving || !saved} onClick={() => void save()} className="w-full py-2.5 rounded-xl bg-emerald-800 text-white font-bold disabled:opacity-50 cursor-pointer">Enregistrer</button>
      <button type="button" disabled={!t?.lines.length || dirty} onClick={print} className="w-full py-2.5 rounded-xl border border-slate-300 font-bold disabled:opacity-50 cursor-pointer">Imprimer le bulletin / PDF</button>
      {dirty && <p className="text-xs text-rose-700">Enregistrez vos changements avant d&apos;imprimer.</p>}
      {data.user.role !== "ADMIN" && <p className="text-xs text-slate-500">Seul l&apos;administrateur imprime avec signature et cachets.</p>}
    </div>
  );
}
