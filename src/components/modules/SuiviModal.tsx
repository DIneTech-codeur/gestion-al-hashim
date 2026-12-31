"use client";
import { useCallback, useEffect, useState } from "react";
import { apiFetch } from "@/lib/transport";
import { generateBulletin, QuranRow } from "@/lib/bulletin";
import type { BootstrapPayload, Learner } from "@/lib/types";

const field = "w-full p-2 rounded-lg border border-slate-300 text-sm";

export default function SuiviModal({ data, learner, notify, onClose }: { data: BootstrapPayload; learner: Learner; notify: (m: string, t?: "success" | "error") => void; onClose: () => void }) {
  const today = new Date().toISOString().slice(0, 10);
  const empty = { date: today, type: "NOUVEAU", surah: "", verses: "", hizb: "", mention: "Bien" };
  const [rows, setRows] = useState<QuranRow[] | null>(null);
  const [form, setForm] = useState(empty);
  const [from, setFrom] = useState(`${data.settings.academicYear.slice(0, 4)}-09-01`);
  const [to, setTo] = useState(today);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const res = await apiFetch(`/api/quran?learnerId=${learner.id}`);
    if (res.ok) setRows((await res.json()).rows);
    else notify("Suivi indisponible.", "error");
  }, [learner.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { void load(); }, [load]);

  async function add() {
    setSaving(true);
    const res = await apiFetch("/api/quran", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...form, learnerId: learner.id }) });
    setSaving(false);
    if (!res.ok) return notify((await res.json()).error || "Refusé.", "error");
    setForm(empty);
    await load();
  }

  async function remove(id: number) {
    if (!window.confirm("Supprimer cette ligne ?")) return;
    const res = await apiFetch(`/api/quran?id=${id}`, { method: "DELETE" });
    if (res.ok) await load();
  }

  const set = (k: keyof typeof empty) => (e: { target: { value: string } }) => setForm({ ...form, [k]: e.target.value });

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-3">
      <div className="bg-white text-slate-900 rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto p-5 space-y-3">
        <div className="flex justify-between gap-2">
          <h3 className="font-extrabold">Suivi du Coran - {learner.firstName} {learner.lastName}</h3>
          <button type="button" onClick={onClose} className="font-bold cursor-pointer">Fermer</button>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <input type="date" className={field} value={form.date} onChange={set("date")} />
          <select className={field} value={form.type} onChange={set("type")}><option value="NOUVEAU">Nouveau</option><option value="REVISION">Révision</option></select>
          <input className={field} placeholder="Sourate" value={form.surah} onChange={set("surah")} />
          <input className={field} placeholder="Versets (ex : 1-20)" value={form.verses} onChange={set("verses")} />
          <input type="number" min={1} max={60} className={field} placeholder="Hizb (1-60)" value={form.hizb} onChange={set("hizb")} />
          <select className={field} value={form.mention} onChange={set("mention")}>{["Excellent", "Très bien", "Bien", "À revoir"].map((m) => <option key={m}>{m}</option>)}</select>
        </div>
        <button type="button" disabled={saving || !form.surah} onClick={() => void add()} className="w-full py-2 rounded-xl bg-emerald-800 text-white text-sm font-bold disabled:opacity-50 cursor-pointer">Ajouter</button>
        <ul className="divide-y text-sm">
          {rows?.length === 0 && <li className="py-2 text-slate-500">Aucune ligne pour le moment.</li>}
          {rows?.map((r) => (
            <li key={r.id} className="py-2 flex justify-between gap-2">
              <span>{r.date.split("-").reverse().join("/")} - {r.type === "REVISION" ? "Révision" : "Nouveau"} - {r.surah} {r.verses}{r.hizb ? ` (hizb ${r.hizb})` : ""} : <b>{r.mention}</b></span>
              {data.user.role === "ADMIN" && <button type="button" onClick={() => void remove(r.id)} className="text-rose-600 cursor-pointer">Suppr.</button>}
            </li>
          ))}
        </ul>
        <div className="border-t pt-3 grid grid-cols-2 gap-2">
          <label className="text-xs font-bold">Du<input type="date" className={field} value={from} onChange={(e) => setFrom(e.target.value)} /></label>
          <label className="text-xs font-bold">Au<input type="date" className={field} value={to} onChange={(e) => setTo(e.target.value)} /></label>
        </div>
        <button type="button" disabled={!rows} onClick={() => generateBulletin(data, learner, rows || [], from, to)} className="w-full py-2 rounded-xl border border-emerald-800 text-emerald-800 text-sm font-bold cursor-pointer">Bulletin PDF</button>
      </div>
    </div>
  );
}
