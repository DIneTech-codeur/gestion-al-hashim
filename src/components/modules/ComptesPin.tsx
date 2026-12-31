"use client";
import { useState } from "react";
import { apiFetch } from "@/lib/transport";
import type { BootstrapPayload } from "@/lib/types";

const field = "w-full p-2.5 rounded-lg border border-slate-300 text-sm";
type Props = { data: BootstrapPayload; notify: (m: string, t?: "success" | "error") => void; onRefresh: () => unknown };

export default function ComptesPin({ data, notify, onRefresh }: Props) {
  const [form, setForm] = useState({ fullName: "", role: "SECRETARIAT", staffId: 0 });
  const [shown, setShown] = useState<{ name: string; pin: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const pinUsers = data.users.filter((u) => u.role !== "ADMIN");

  async function send(body: object, name: string) {
    setBusy(true);
    const res = await apiFetch("/api/users/pin", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const j = await res.json();
    setBusy(false);
    if (!res.ok) return notify(j.error || "Refusé.", "error");
    setShown({ name, pin: j.pin });
    setForm({ fullName: "", role: "SECRETARIAT", staffId: 0 });
    await onRefresh();
  }

  const teacher = form.role === "ENSEIGNANT";
  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3 text-sm">
      <h3 className="font-bold">Comptes du personnel (PIN)</h3>
      <div className="grid sm:grid-cols-2 gap-2">
        <select aria-label="Rôle" className={field} value={form.role} onChange={(e) => setForm({ fullName: "", role: e.target.value, staffId: 0 })}>
          <option value="SECRETARIAT">Secrétaire</option>
          <option value="COMPTABLE">Comptable</option>
          <option value="ENSEIGNANT">Enseignant</option>
        </select>
        {teacher ? (
          <select aria-label="Enseignant" className={field} value={form.staffId} onChange={(e) => {
            const s = data.staff.find((x) => x.id === Number(e.target.value));
            setForm({ ...form, staffId: s?.id || 0, fullName: s ? `${s.firstName} ${s.lastName}` : "" });
          }}>
            <option value={0}>Choisir dans le personnel</option>
            {data.staff.map((s) => <option key={s.id} value={s.id}>{s.firstName} {s.lastName}</option>)}
          </select>
        ) : (
          <input aria-label="Nom complet" placeholder="Nom complet" className={field} value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} />
        )}
      </div>
      <button type="button" disabled={busy || !form.fullName.trim()} onClick={() => void send(form, form.fullName)} className="w-full py-2.5 rounded-xl bg-emerald-800 text-white font-bold disabled:opacity-50 cursor-pointer">Créer et générer le PIN</button>
      {shown && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-center space-y-2">
          <p>PIN de {shown.name}, affiché une seule fois</p>
          <p className="text-3xl font-extrabold tracking-[0.3em]">{shown.pin}</p>
          <a className="underline font-bold" target="_blank" rel="noreferrer" href={`https://wa.me/?text=${encodeURIComponent(`AL-HASHIM : votre PIN est ${shown.pin}. Ne le partagez pas. ${window.location.origin}`)}`}>Envoyer par WhatsApp</a>
          <button type="button" onClick={() => setShown(null)} className="block mx-auto text-slate-600 cursor-pointer">Masquer</button>
        </div>
      )}
      <ul className="divide-y divide-slate-100">
        {pinUsers.map((u) => (
          <li key={u.id} className="py-2 flex justify-between items-center gap-2">
            <span>{u.fullName}{u.isActive ? "" : " (suspendu)"}</span>
            <button type="button" disabled={busy} onClick={() => { if (window.confirm(`Nouveau PIN pour ${u.fullName} ? L'ancien ne marchera plus.`)) void send({ userId: u.id }, u.fullName); }} className="px-2.5 py-1 rounded-lg border border-emerald-800 text-emerald-800 text-xs font-bold cursor-pointer">Nouveau PIN</button>
          </li>
        ))}
      </ul>
    </div>
  );
}
