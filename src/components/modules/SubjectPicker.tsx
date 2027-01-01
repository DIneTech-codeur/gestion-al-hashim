"use client";
import { useState } from "react";
import { apiFetch } from "@/lib/transport";
import { SUBJECTS } from "@/lib/subjects";

export default function SubjectPicker({ target, initial, onDone, notify }: {
  target: { learnerId: number } | { formationId: number }; initial: string[];
  onDone: () => void; notify: (m: string, t?: "success" | "error") => void;
}) {
  const [picked, setPicked] = useState(initial);
  const [saving, setSaving] = useState(false);

  async function save(subjects: string[]) {
    setSaving(true);
    const res = await apiFetch("/api/marks", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...target, subjects }) });
    setSaving(false);
    if (!res.ok) return notify((await res.json()).error || "Refusé.", "error");
    notify("Matières enregistrées.", "success");
    onDone();
  }

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-3 space-y-2">
      <div className="grid grid-cols-2 gap-1">
        {SUBJECTS.map((s) => (
          <label key={s.name} className="flex items-center gap-2 p-2 rounded-lg border border-slate-200">
            <input type="checkbox" className="w-5 h-5 accent-emerald-800" checked={picked.includes(s.name)} onChange={() => setPicked(picked.includes(s.name) ? picked.filter((x) => x !== s.name) : [...picked, s.name])} />
            <span className="text-sm">{s.name}</span>
          </label>
        ))}
      </div>
      <button type="button" disabled={saving || !picked.length} onClick={() => void save(picked)} className="w-full py-2.5 rounded-xl bg-emerald-800 text-white font-bold disabled:opacity-50 cursor-pointer">Valider {picked.length} matière(s)</button>
      {"learnerId" in target && <button type="button" disabled={saving} onClick={() => void save([])} className="w-full py-2 text-sm font-bold text-slate-600 cursor-pointer">Reprendre les matières de sa formation</button>}
    </div>
  );
}
