"use client";
import { useCallback, useEffect, useState } from "react";
import { apiFetch } from "@/lib/transport";
import { KIND_LABELS, KINDS, type Kind } from "@/lib/subjects";
import SubjectPicker from "./SubjectPicker";
import type { BootstrapPayload } from "@/lib/types";

type Student = { id: number; name: string; mark: number | null };
const field = "w-full p-3 rounded-xl border border-slate-300 bg-white";

export default function NotesModule({ data, notify }: { data: BootstrapPayload; notify: (m: string, t?: "success" | "error") => void }) {
  const [period, setPeriod] = useState(1);
  const [kind, setKind] = useState<Kind>("I1");
  const [formationId, setFormationId] = useState(data.formations[0]?.id || 0);
  const [subject, setSubject] = useState("");
  const [lists, setLists] = useState<{ subjects: string[]; available: string[] } | null>(null);
  const [picking, setPicking] = useState(false);
  const canPick = data.user.role === "ADMIN" || data.user.role === "SECRETARIAT";
  const [students, setStudents] = useState<Student[] | null>(null);
  const [typed, setTyped] = useState<Record<number, string>>({});
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setStudents(null);
    setTyped({});
    const res = await apiFetch(`/api/marks?${new URLSearchParams({ formationId: String(formationId), period: String(period), kind, subject })}`);
    if (!res.ok) return notify("Liste indisponible.", "error");
    const list = await res.json();
    setLists(list);
    // Première matière de la formation si celle choisie n'en fait pas partie.
    if (!list.available.includes(subject)) return setSubject(list.available[0] || "");
    setStudents(list.learners);
  }, [formationId, period, kind, subject]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { void load(); }, [load]); // eslint-disable-line react-hooks/set-state-in-effect

  const count = Object.keys(typed).length;

  async function save() {
    setSaving(true);
    const entries = Object.entries(typed).map(([id, mark]) => ({ learnerId: Number(id), kind, subject, mark }));
    const res = await apiFetch("/api/marks", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ period, entries }) });
    setSaving(false);
    if (!res.ok) return notify((await res.json()).error || "Refusé.", "error");
    notify("Notes enregistrées.", "success");
    await load();
  }

  // Changer de liste effacerait la saisie en cours.
  const change = (apply: () => void) => {
    if (!count || window.confirm("Les notes non enregistrées seront perdues. Continuer ?")) apply();
  };

  return (
    <div className="max-w-xl space-y-3">
      <div className="grid grid-cols-2 gap-2">
        <select aria-label="Trimestre" className={field} value={period} onChange={(e) => { const v = Number(e.target.value); change(() => setPeriod(v)); }}>
          {[1, 2, 3].map((p) => <option key={p} value={p}>Trimestre {p}</option>)}
        </select>
        <select aria-label="Évaluation" className={field} value={kind} onChange={(e) => { const v = e.target.value as Kind; change(() => setKind(v)); }}>
          {KINDS.map((k) => <option key={k} value={k}>{KIND_LABELS[k]}</option>)}
        </select>
        <select aria-label="Formation" className={field} value={formationId} onChange={(e) => { const v = Number(e.target.value); change(() => { setFormationId(v); setLists(null); setPicking(false); }); }}>
          {data.formations.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
        </select>
        <select aria-label="Matière" className={field} value={subject} onChange={(e) => { const v = e.target.value; change(() => setSubject(v)); }}>
          {lists?.available.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>

      {canPick && lists && <button type="button" onClick={() => setPicking(!picking)} className="w-full py-2.5 rounded-xl border border-slate-300 bg-white font-bold cursor-pointer">Matières de la formation ({lists.subjects.length})</button>}
      {picking && lists && <SubjectPicker key={formationId} target={{ formationId }} initial={lists.subjects} notify={notify} onDone={() => { setPicking(false); void load(); }} />}
      {lists && !lists.available.length ? <p className="p-4 rounded-xl bg-amber-50 border border-amber-200">Aucune matière pour cette formation. {canPick ? "Touchez « Matières de la formation » pour les cocher." : "Demandez à l’administrateur de les choisir."}</p> : <>

      <div className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100">
        {!students && <p className="p-4 text-slate-500">Chargement...</p>}
        {students && !students.length && <p className="p-4 text-slate-500">Aucun élève ne suit cette matière dans cette formation.</p>}
        {students?.map((s) => (
          <label key={s.id} className="flex items-center justify-between gap-3 px-4 py-2">
            <span>{s.name}</span>
            <input inputMode="decimal" placeholder="/20" className="w-20 p-2 rounded-lg border border-slate-300 text-center" value={typed[s.id] ?? s.mark ?? ""} onChange={(e) => setTyped({ ...typed, [s.id]: e.target.value })} />
          </label>
        ))}
      </div>
      <p className="text-xs text-slate-500">Absence non justifiée : 0.</p>
      <button type="button" disabled={!count || saving} onClick={() => void save()} className="w-full py-3 rounded-xl bg-emerald-800 text-white font-bold disabled:opacity-50 cursor-pointer">Enregistrer les notes</button>
      </>}
    </div>
  );
}
