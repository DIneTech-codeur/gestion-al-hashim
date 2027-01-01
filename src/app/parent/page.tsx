"use client";
import { FormEvent, useCallback, useEffect, useState } from "react";
import { average, fr } from "@/lib/subjects";

type Child = {
  id: number; name: string; matricule: string; formation: string; paid: number; due: number;
  payments: { date: string; receipt: string; amount: number }[];
  attendance: { date: string; status: string }[];
  notes: { date: string; category: string; content: string }[];
  marks: { period: number; subject: string; mark: number }[];
  quran: { date: string; surah: string; verses: string; mention: string }[];
};

const field = "w-full p-3 rounded-xl border border-slate-300 text-base";
const day = (d: string) => d.split("-").reverse().join("/");
const money = (n: number) => `${n.toLocaleString("fr-FR")} FCFA`;
const LABELS: Record<string, string> = { MALADIE: "Maladie", MANQUEMENT: "Manquement", PROGRES: "Progrès", REMARQUE: "Remarque" };

function Block({ title, lines, empty }: { title: string; lines: string[]; empty: string }) {
  return (
    <details className="border-t border-slate-100 py-3">
      <summary className="font-bold cursor-pointer">{title} ({lines.length})</summary>
      <ul className="mt-2 space-y-1">
        {!lines.length && <li className="text-slate-500">{empty}</li>}
        {lines.map((t, i) => <li key={i}>{t}</li>)}
      </ul>
    </details>
  );
}

export default function ParentPage() {
  const [children, setChildren] = useState<Child[] | null>(null);
  const [ready, setReady] = useState(false);
  const [phone, setPhone] = useState("");
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/parent", { cache: "no-store" });
      setChildren(res.ok ? (await res.json()).children : null);
    } catch {
      setError("Vérifiez votre connexion Internet.");
    }
    setReady(true);
  }, []);

  useEffect(() => { void load(); }, [load]); // eslint-disable-line react-hooks/set-state-in-effect

  async function login(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/parent/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ phone, pin }) });
      if (res.ok) { setPin(""); await load(); }
      else setError((await res.json()).error);
    } catch {
      setError("Vérifiez votre connexion Internet.");
    }
    setBusy(false);
  }

  async function logout() {
    await fetch("/api/parent/login", { method: "DELETE" });
    setChildren(null);
  }

  return (
    <main className="min-h-screen bg-slate-100 text-slate-900 p-4">
      <div className="max-w-md mx-auto space-y-4">
        <header className="bg-emerald-950 text-white rounded-2xl p-4 flex justify-between items-center">
          <div><h1 className="text-lg font-extrabold">AL-HASHIM</h1><p className="text-amber-300 text-sm">Espace parent</p></div>
          {children && <button type="button" onClick={() => void logout()} className="underline text-sm cursor-pointer">Quitter</button>}
        </header>

        {ready && !children && (
          <form onSubmit={login} className="bg-white rounded-2xl p-5 space-y-3">
            <label className="block text-sm font-bold">Votre numéro de téléphone
              <input type="tel" required autoComplete="tel" className={field} value={phone} onChange={(e) => setPhone(e.target.value)} />
            </label>
            <label className="block text-sm font-bold">Votre PIN à 6 chiffres
              <input type="password" inputMode="numeric" maxLength={6} required className={field} value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))} />
            </label>
            {error && <p role="alert" className="text-rose-700 text-sm">{error}</p>}
            <button type="submit" disabled={busy} className="w-full py-3 rounded-xl bg-emerald-800 text-white font-bold disabled:opacity-50 cursor-pointer">Voir mes enfants</button>
            <p className="text-xs text-slate-500">Pas de PIN ? Demandez-le à l&apos;administration.</p>
          </form>
        )}

        {children?.length === 0 && <p className="bg-white rounded-2xl p-5">Aucun enfant relié à ce numéro. Contactez l&apos;administration.</p>}

        {children?.map((c) => {
          const count = (s: string) => c.attendance.filter((a) => a.status === s).length;
          return (
            <section key={c.id} className="bg-white rounded-2xl p-4 text-sm">
              <h2 className="text-base font-extrabold">{c.name}</h2>
              <p className="text-slate-500">{c.formation} - {c.matricule}</p>
              <p className="my-3">Payé : <b>{money(c.paid)}</b><br />Reste à payer : <b>{money(c.due)}</b></p>
              <p className="mb-3">{count("PRESENT")} présence(s), {count("RETARD")} retard(s), {count("ABSENT")} absence(s)</p>
              {[1, 2, 3].map((p) => {
                const m = c.marks.filter((x) => x.period === p);
                const mean = average(m.map((x) => x.mark));
                return mean === null ? null : <Block key={p} title={`Bulletin trimestre ${p} - moyenne ${fr(mean)}`} empty="" lines={m.map((x) => `${x.subject} : ${fr(x.mark)} / 20`)} />;
              })}
              <Block title="Remarques" empty="Aucune remarque." lines={c.notes.map((n) => `${day(n.date)} - ${LABELS[n.category] || n.category} : ${n.content}`)} />
              <Block title="Absences et retards" empty="Aucun." lines={c.attendance.filter((a) => a.status !== "PRESENT").map((a) => `${day(a.date)} - ${a.status === "RETARD" ? "Retard" : "Absent"}`)} />
              <Block title="Suivi du Coran" empty="Rien pour le moment." lines={c.quran.map((q) => `${day(q.date)} - ${q.surah} ${q.verses} : ${q.mention}`)} />
              <Block title="Paiements" empty="Aucun paiement." lines={c.payments.map((p) => `${day(p.date)} - ${p.receipt} - ${money(p.amount)}`)} />
            </section>
          );
        })}
      </div>
    </main>
  );
}
