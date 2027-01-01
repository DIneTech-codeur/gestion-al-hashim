"use client";
import { useCallback, useEffect, useState } from "react";
import { jsPDF } from "jspdf";
import { apiFetch } from "@/lib/transport";
import { average, fr, SUBJECTS } from "@/lib/subjects";
import type { BootstrapPayload, Learner } from "@/lib/types";

type Row = { period: number; subject: string; mark: number };

export default function BulletinTab({ data, learner: l, notify }: { data: BootstrapPayload; learner: Learner; notify: (m: string, t?: "success" | "error") => void }) {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [period, setPeriod] = useState(1);
  const [marks, setMarks] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const fill = (all: Row[], p: number) => setMarks(Object.fromEntries(all.filter((r) => r.period === p).map((r) => [r.subject, String(r.mark)])));

  const load = useCallback(async (p: number) => {
    const res = await apiFetch(`/api/marks?learnerId=${l.id}`);
    if (!res.ok) return notify("Bulletin indisponible.", "error");
    const all: Row[] = (await res.json()).rows;
    setRows(all);
    fill(all, p);
  }, [l.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { void load(1); }, [load]); // eslint-disable-line react-hooks/set-state-in-effect

  async function save() {
    setSaving(true);
    const res = await apiFetch("/api/marks", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ learnerId: l.id, period, marks }) });
    setSaving(false);
    if (!res.ok) return notify((await res.json()).error || "Refusé.", "error");
    notify("Notes enregistrées.", "success");
    await load(period);
  }

  const saved = (rows || []).filter((r) => r.period === period);
  const mean = average(saved.map((r) => r.mark));

  function pdf() {
    const doc = new jsPDF({ unit: "mm", format: "a4" });
    doc.setFont("helvetica", "bold");
    doc.setFontSize(13);
    doc.text(data.settings.centerName, 105, 18, { align: "center", maxWidth: 180 });
    doc.text(`Bulletin - Trimestre ${period} - ${data.settings.academicYear}`, 105, 32, { align: "center" });
    doc.setFontSize(11);
    doc.text(`${l.lastName.toUpperCase()} ${l.firstName} - ${l.matricule}`, 20, 44);
    let y = 54;
    const row = (a: string, b: string, bold = false) => {
      doc.setFont("helvetica", bold ? "bold" : "normal");
      doc.rect(20, y, 120, 8);
      doc.rect(140, y, 50, 8);
      doc.text(a, 23, y + 5.5);
      doc.text(b, 165, y + 5.5, { align: "center" });
      y += 8;
    };
    row("Matière", "Note / 20", true);
    SUBJECTS.forEach((s) => { const r = saved.find((x) => x.subject === s); if (r) row(s, fr(r.mark)); });
    row("Moyenne", mean === null ? "-" : fr(mean), true);
    y += 16;
    doc.setFont("helvetica", "normal");
    doc.text("Le Directeur", 160, y);
    doc.text("Le Parent", 25, y);
    doc.save(`bulletin-T${period}-${l.matricule}.pdf`);
  }

  return (
    <div className="space-y-3">
      <select aria-label="Trimestre" className="w-full p-2.5 rounded-lg border border-slate-300" value={period} onChange={(e) => { const p = Number(e.target.value); setPeriod(p); fill(rows || [], p); }}>
        {[1, 2, 3].map((p) => <option key={p} value={p}>Trimestre {p}</option>)}
      </select>
      <div className="grid grid-cols-2 gap-2">
        {SUBJECTS.map((s) => (
          <label key={s} className="flex items-center justify-between gap-2 border border-slate-200 rounded-lg px-2 py-1.5">
            <span>{s}</span>
            <input inputMode="decimal" className="w-14 p-1.5 rounded border border-slate-300 text-center" value={marks[s] || ""} onChange={(e) => setMarks({ ...marks, [s]: e.target.value })} />
          </label>
        ))}
      </div>
      <p className="font-bold">Moyenne enregistrée : {mean === null ? "-" : `${fr(mean)} / 20`}</p>
      <button type="button" disabled={saving || !rows} onClick={() => void save()} className="w-full py-2.5 rounded-xl bg-emerald-800 text-white font-bold disabled:opacity-50 cursor-pointer">Enregistrer les notes</button>
      <button type="button" disabled={!saved.length} onClick={pdf} className="w-full py-2.5 rounded-xl border border-slate-300 font-bold disabled:opacity-50 cursor-pointer">Bulletin PDF</button>
    </div>
  );
}
