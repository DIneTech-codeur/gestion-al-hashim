"use client";

import React, { useState } from "react";
import { apiFetch } from "@/lib/transport";
import { StaffMember } from "@/lib/types";

export default function LeaveModal({ staff, onClose, onDone }: { staff: StaffMember[]; onClose: () => void; onDone: (message: string) => void }) {
  const today = new Date().toISOString().slice(0, 10);
  const [form, setForm] = useState({ type: "VACANCES", from: today, to: today, staffId: 0 });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const field = "w-full mt-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm";

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await apiFetch("/api/staff", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ entity: "leave", ...form }),
      });
      const j = await res.json();
      if (res.ok) return onDone(j.message);
      setError(j.error || "Erreur.");
    } catch {
      setError("Erreur réseau.");
    }
    setBusy(false);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
      <form onSubmit={submit} className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-6 space-y-3 text-xs font-bold text-slate-700">
        <h3 className="text-base text-slate-900">Vacances / Congés</h3>
        <label className="block">Type
          <select className={field} value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
            <option value="VACANCES">Vacances (non payées)</option>
            <option value="CONGE">Congé (payé)</option>
            <option value="FERIE">Jour férié (payé)</option>
            <option value="ANNULER">Annuler une période</option>
          </select>
        </label>
        <div className="grid grid-cols-2 gap-2">
          <label>Du
            <input type="date" required className={field} value={form.from} onChange={(e) => setForm({ ...form, from: e.target.value })} />
          </label>
          <label>Au
            <input type="date" required min={form.from} className={field} value={form.to} onChange={(e) => setForm({ ...form, to: e.target.value })} />
          </label>
        </div>
        <label className="block">Pour
          <select className={field} value={form.staffId} onChange={(e) => setForm({ ...form, staffId: Number(e.target.value) })}>
            <option value={0}>Tout le personnel</option>
            {staff.map((s) => <option key={s.id} value={s.id}>{s.firstName} {s.lastName}</option>)}
          </select>
        </label>
        {error && <p className="text-red-600">{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl bg-slate-100 cursor-pointer">Annuler</button>
          <button type="submit" disabled={busy} className="px-4 py-2 rounded-xl bg-emerald-800 text-white cursor-pointer disabled:opacity-50">Valider</button>
        </div>
      </form>
    </div>
  );
}
