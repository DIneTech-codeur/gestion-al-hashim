"use client";
import React, { useCallback, useEffect, useState } from "react";
import { X } from "lucide-react";
import { apiFetch } from "@/lib/transport";
import CodeParent from "./CodeParent";
import BulletinTab from "./BulletinTab";
import { CATEGORIES, frDate, generateBilan, NoteRow } from "@/lib/bilan";
import type { BootstrapPayload, Learner } from "@/lib/types";

const field = "w-full p-2.5 rounded-lg border border-slate-300 text-sm";
const TABS = ["Infos", "Paiements", "Présences", "Suivi", "Bulletin"] as const;

export default function FicheEleve({ data, learner: l, notify, onClose, onCoran, actions }: {
  data: BootstrapPayload;
  learner: Learner;
  notify: (m: string, t?: "success" | "error") => void;
  onClose: () => void;
  onCoran: () => void;
  actions?: React.ReactNode;
}) {
  const role = data.user.role;
  const finances = role === "ADMIN" || role === "COMPTABLE";
  const canNote = role === "ADMIN" || role === "SECRETARIAT" || role === "ENSEIGNANT";
  const tabs = TABS.filter((t) => (t === "Paiements" ? finances : t === "Suivi" || t === "Bulletin" ? canNote : true));
  const [tab, setTab] = useState<(typeof TABS)[number]>("Infos");
  const empty = { date: new Date().toISOString().slice(0, 10), category: "REMARQUE", content: "", visibleToParent: false };
  const [form, setForm] = useState(empty);
  const [notes, setNotes] = useState<NoteRow[] | null>(null);
  const [saving, setSaving] = useState(false);
  const [internal, setInternal] = useState(false);

  const load = useCallback(async () => {
    const res = await apiFetch(`/api/notes?learnerId=${l.id}`);
    if (res.ok) setNotes((await res.json()).rows);
    else notify("Notes indisponibles.", "error");
  }, [l.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { if (canNote) void load(); }, [canNote, load]); // eslint-disable-line react-hooks/set-state-in-effect

  async function add() {
    setSaving(true);
    const res = await apiFetch("/api/notes", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...form, learnerId: l.id }) });
    setSaving(false);
    if (!res.ok) return notify((await res.json()).error || "Refusé.", "error");
    setForm(empty);
    notify("Note enregistrée.", "success");
    await load();
  }

  async function remove(id: number) {
    if (!window.confirm("Supprimer cette note ?")) return;
    const res = await apiFetch(`/api/notes?id=${id}`, { method: "DELETE" });
    if (res.ok) await load();
  }

  const formation = data.allFormationsCatalog.find((f) => f.id === l.formationId)?.name;
  const payments = data.payments.filter((p) => p.learnerId === l.id);
  const att = data.learnerAttendance.filter((a) => a.learnerId === l.id);
  const count = (s: string) => att.filter((a) => a.status === s).length;
  const info: [string, string][] = [
    ["Naissance", `${frDate(l.birthDate)} à ${l.birthPlace} (${l.nationality})`],
    ["Statut", l.status],
    ["Adresse", l.address],
    ["Niveau Coran", l.quranLevel],
    ["Scolarité antérieure", l.previousSchooling || "Non renseignée"],
    ["Notes administratives", l.administrativeNotes || "Aucune"],
  ];

  return (
    <div className="fixed inset-0 z-40 bg-slate-900/60 flex items-center justify-center sm:p-4">
      <div role="dialog" aria-modal="true" aria-label="Fiche élève" className="bg-white text-slate-900 w-full h-full sm:h-auto sm:max-h-[92vh] sm:max-w-2xl sm:rounded-2xl flex flex-col overflow-hidden">
        <div className="bg-emerald-950 text-white p-4 flex gap-3 items-start">
          {l.photoDataUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={l.photoDataUrl} alt="" className="w-16 h-16 rounded-xl object-cover" />
          ) : (
            <div className="w-16 h-16 rounded-xl bg-white/10 flex items-center justify-center text-xl font-bold">{l.firstName[0]}{l.lastName[0]}</div>
          )}
          <div className="flex-1 min-w-0 text-sm">
            <h3 className="text-lg font-bold leading-tight">{l.lastName.toUpperCase()} {l.firstName}</h3>
            <p className="text-amber-300">{l.matricule} - {formation}</p>
            <p>{l.guardianName} : <a className="underline" href={`tel:${l.guardianPhone}`}>{l.guardianPhone}</a></p>
          </div>
          <button type="button" onClick={onClose} aria-label="Fermer" className="p-1.5 rounded-lg hover:bg-white/10 cursor-pointer"><X className="w-5 h-5" /></button>
        </div>
        <div className="flex border-b border-slate-200">
          {tabs.map((t) => (
            <button key={t} type="button" onClick={() => setTab(t)} aria-pressed={tab === t} className={`flex-1 py-3 text-sm font-bold border-b-2 cursor-pointer ${tab === t ? "border-emerald-800 text-emerald-900" : "border-transparent text-slate-500"}`}>{t}</button>
          ))}
        </div>
        <div className="flex-1 overflow-y-auto p-4 space-y-4 text-sm">
          {tab === "Infos" && (
            <>
              <dl className="divide-y divide-slate-100">
                {info.map(([k, v]) => (
                  <div key={k} className="py-2"><dt className="text-xs text-slate-500">{k}</dt><dd className="font-semibold">{v}</dd></div>
                ))}
              </dl>
              {(role === "ADMIN" || role === "SECRETARIAT") && <CodeParent learnerId={l.id} phone={l.guardianPhone} notify={notify} />}
              {actions}
            </>
          )}
          {tab === "Paiements" && (
            <>
              <p className="font-bold">Total payé : {payments.reduce((s, p) => s + p.amount, 0).toLocaleString("fr-FR")} FCFA</p>
              <ul className="divide-y divide-slate-100">
                {!payments.length && <li className="py-2 text-slate-500">Aucun paiement enregistré.</li>}
                {payments.map((p) => (
                  <li key={p.id} className="py-2 flex justify-between gap-2"><span>{frDate(p.paymentDate)} - {p.receiptNumber}</span><b>{p.amount.toLocaleString("fr-FR")} FCFA</b></li>
                ))}
              </ul>
            </>
          )}
          {tab === "Présences" && (
            <>
              <p className="font-bold">{count("PRESENT")} présence(s), {count("RETARD")} retard(s), <span className="text-rose-700">{count("ABSENT")} absence(s)</span></p>
              <ul className="divide-y divide-slate-100">
                {!att.length && <li className="py-2 text-slate-500">Aucun appel enregistré.</li>}
                {att.slice(0, 60).map((a) => (
                  <li key={a.id} className="py-2 flex justify-between"><span>{frDate(a.date)}</span><b>{a.status === "PRESENT" ? "Présent" : a.status === "RETARD" ? "Retard" : "Absent"}</b></li>
                ))}
              </ul>
            </>
          )}
          {tab === "Bulletin" && <BulletinTab data={data} learner={l} notify={notify} />}
          {tab === "Suivi" && (
            <>
              <div className="space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <input type="date" aria-label="Date" className={field} value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
                  <select aria-label="Type" className={field} value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                    {Object.entries(CATEGORIES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select>
                </div>
                <textarea aria-label="Note" rows={2} maxLength={500} placeholder="Écrire la note" className={field} value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} />
                <label className="flex items-center gap-2"><input type="checkbox" checked={form.visibleToParent} onChange={(e) => setForm({ ...form, visibleToParent: e.target.checked })} />Visible par le parent</label>
                <button type="button" disabled={saving || !form.content.trim()} onClick={() => void add()} className="w-full py-2.5 rounded-xl bg-emerald-800 text-white font-bold disabled:opacity-50 cursor-pointer">Enregistrer la note</button>
              </div>
              <ul className="divide-y divide-slate-100">
                {notes?.length === 0 && <li className="py-2 text-slate-500">Aucune note pour le moment.</li>}
                {notes?.map((n) => (
                  <li key={n.id} className="py-2">
                    <div className="flex justify-between gap-2 text-xs text-slate-500">
                      <span>{frDate(n.date)} - {CATEGORIES[n.category]} - {n.recordedBy}{n.visibleToParent ? " - visible parent" : ""}</span>
                      {role === "ADMIN" && <button type="button" onClick={() => void remove(n.id)} className="text-rose-600 cursor-pointer">Supprimer</button>}
                    </div>
                    <p>{n.content}</p>
                  </li>
                ))}
              </ul>
              <button type="button" onClick={onCoran} className="w-full py-2.5 rounded-xl border border-emerald-800 text-emerald-800 font-bold cursor-pointer">Suivi du Coran</button>
              <label className="flex items-center gap-2"><input type="checkbox" checked={internal} onChange={(e) => setInternal(e.target.checked)} />Inclure les notes internes dans le bilan</label>
              <button type="button" disabled={!notes} onClick={() => generateBilan(data, l, notes || [], { finances, internal })} className="w-full py-2.5 rounded-xl border border-slate-300 font-bold cursor-pointer">Bilan annuel PDF</button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
