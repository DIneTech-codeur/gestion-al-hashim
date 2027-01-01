"use client";
import { FormEvent, ReactNode, useCallback, useEffect, useState } from "react";
import { fr, KINDS, mention, rankText, type Report } from "@/lib/subjects";

type Child = {
  id: number; name: string; matricule: string; formation: string; paid: number; due: number;
  payments: { date: string; receipt: string; amount: number }[];
  attendance: { date: string; status: string }[];
  notes: { date: string; category: string; content: string }[];
  quran: { date: string; surah: string; verses: string; mention: string }[];
  report: Report;
};

const TABS = ["Bulletin", "Suivi", "Présences", "Paiements"] as const;
const field = "mt-1 w-full p-3.5 rounded-2xl border border-slate-200 bg-slate-50 text-base font-normal outline-none focus:border-[#0c215c]";
const day = (d: string) => d.split("-").reverse().join("/");
const money = (n: number) => `${n.toLocaleString("fr-FR")} F`;
const LABELS: Record<string, string> = { MALADIE: "Maladie", MANQUEMENT: "Manquement", PROGRES: "Progrès", REMARQUE: "Remarque" };
const TONES: Record<string, string> = { MALADIE: "bg-sky-100 text-sky-800", MANQUEMENT: "bg-rose-100 text-rose-800", PROGRES: "bg-green-100 text-green-800", REMARQUE: "bg-amber-100 text-amber-900" };

const Card = ({ children }: { children: ReactNode }) => <div className="bg-white rounded-2xl p-4 shadow-sm">{children}</div>;
const Empty = ({ text }: { text: string }) => <Card><p className="text-center text-slate-500 py-4">{text}</p></Card>;

function ChildView({ c }: { c: Child }) {
  const [tab, setTab] = useState<(typeof TABS)[number]>("Bulletin");
  const count = (s: string) => c.attendance.filter((a) => a.status === s).length;
  const ratio = c.paid + c.due > 0 ? Math.round((c.paid / (c.paid + c.due)) * 100) : 0;
  const terms = [1, 2, 3].map((p) => ({ p, ...c.report.periods[p] })).filter((t) => t.lines.some((l) => Object.keys(l.notes).length));
  const absences = c.attendance.filter((a) => a.status !== "PRESENT");

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-3 gap-2 text-center">
        {([["Présences", count("PRESENT"), "text-green-700"], ["Retards", count("RETARD"), "text-amber-600"], ["Absences", count("ABSENT"), "text-rose-700"]] as const).map(([label, n, tone]) => (
          <Card key={label}><p className={`text-2xl font-extrabold ${tone}`}>{n}</p><p className="text-xs text-slate-500">{label}</p></Card>
        ))}
      </div>
      <Card>
        <div className="flex justify-between text-sm"><span className="text-slate-500">Reste à payer</span><b className="text-base">{money(c.due)}</b></div>
        <div role="progressbar" aria-valuenow={ratio} aria-valuemin={0} aria-valuemax={100} aria-label="Part payée" className="mt-2 h-2.5 rounded-full bg-slate-100 overflow-hidden">
          <div className="h-full rounded-full bg-[#d9a93f]" style={{ width: `${ratio}%` }} />
        </div>
        <p className="mt-1 text-xs text-slate-500">{money(c.paid)} payés ({ratio} %)</p>
      </Card>

      <nav className="grid grid-cols-4 gap-1 bg-white rounded-2xl p-1 shadow-sm">
        {TABS.map((t) => (
          <button key={t} type="button" aria-pressed={tab === t} onClick={() => setTab(t)} className={`py-2.5 rounded-xl text-xs font-bold cursor-pointer ${tab === t ? "bg-[#07163f] text-[#f4d08f]" : "text-slate-500"}`}>{t}</button>
        ))}
      </nav>

      {tab === "Bulletin" && (terms.length ? terms.map(({ p, lines, average, rank }) => {
        const r = average === null ? null : mention(average);
        return (
          <Card key={p}>
            <div className="flex justify-between items-center">
              <h3 className="font-extrabold">Trimestre {p}</h3>
              {r && <span className={`px-3 py-1 rounded-full text-xs font-bold ${r.admis ? "bg-green-100 text-green-800" : "bg-rose-100 text-rose-800"}`}>{r.admis ? "Admis" : "Non admis"}</span>}
            </div>
            {r && average !== null ? <p className="my-2"><span className="text-3xl font-extrabold text-[#07163f]">{fr(average)}/20</span> <span className="text-sm text-slate-500">{r.label} - Rang : {rankText(rank)}</span></p>
              : <p className="my-2 text-sm text-slate-500">Notes en cours de saisie.</p>}
            <ul className="space-y-2">
              {lines.filter((l) => Object.keys(l.notes).length).map((l) => (
                <li key={l.subject} className="border-t border-slate-100 pt-2">
                  <div className="flex justify-between text-sm"><span>{l.subject}</span><b>{l.average === null ? "-" : `${fr(l.average)}/20`}</b></div>
                  <p className="text-xs text-slate-500">{KINDS.filter((k) => l.notes[k] !== undefined).map((k) => `${k} : ${fr(l.notes[k]!)}`).join("  ")}</p>
                </li>
              ))}
            </ul>
          </Card>
        );
      }) : <Empty text="Le bulletin n’est pas encore disponible." />)}
      {tab === "Bulletin" && c.report.annual.average !== null && <Card><p className="font-extrabold">Moyenne annuelle : {fr(c.report.annual.average)}/20</p><p className="text-sm text-slate-500">Rang : {rankText(c.report.annual.rank)}</p></Card>}

      {tab === "Suivi" && (
        <>
          {!c.notes.length && !c.quran.length && <Empty text="Rien à signaler pour le moment." />}
          {c.notes.map((n, i) => (
            <Card key={i}>
              <div className="flex justify-between items-center text-xs">
                <span className={`px-2.5 py-1 rounded-full font-bold ${TONES[n.category] || TONES.REMARQUE}`}>{LABELS[n.category] || n.category}</span>
                <span className="text-slate-500">{day(n.date)}</span>
              </div>
              <p className="mt-2 text-sm">{n.content}</p>
            </Card>
          ))}
          {c.quran.length > 0 && (
            <Card>
              <h3 className="font-extrabold mb-2">Suivi du Coran</h3>
              <ul className="divide-y divide-slate-100 text-sm">
                {c.quran.map((q, i) => <li key={i} className="py-2 flex justify-between gap-2"><span>{q.surah} {q.verses}<br /><span className="text-xs text-slate-500">{day(q.date)}</span></span><b>{q.mention}</b></li>)}
              </ul>
            </Card>
          )}
        </>
      )}

      {tab === "Présences" && (absences.length ? (
        <Card><ul className="divide-y divide-slate-100 text-sm">
          {absences.map((a, i) => <li key={i} className="py-2.5 flex justify-between"><span>{day(a.date)}</span><b className={a.status === "RETARD" ? "text-amber-600" : "text-rose-700"}>{a.status === "RETARD" ? "Retard" : "Absent"}</b></li>)}
        </ul></Card>
      ) : <Empty text="Aucune absence ni retard." />)}

      {tab === "Paiements" && (c.payments.length ? (
        <Card><ul className="divide-y divide-slate-100 text-sm">
          {c.payments.map((p) => <li key={p.receipt} className="py-2.5 flex justify-between gap-2"><span>{day(p.date)}<br /><span className="text-xs text-slate-500">{p.receipt}</span></span><b>{money(p.amount)}</b></li>)}
        </ul></Card>
      ) : <Empty text="Aucun paiement enregistré." />)}
    </div>
  );
}

export default function ParentPage() {
  const [children, setChildren] = useState<Child[] | null>(null);
  const [selected, setSelected] = useState(0);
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
    setSelected(0);
  }

  const child = children?.[selected] || children?.[0];

  return (
    <main className="min-h-screen bg-[#f3f1ec] text-slate-900 pb-8">
      <header className="bg-[#07163f] text-white px-4 pt-6 pb-16 rounded-b-[2rem]">
        <div className="max-w-md mx-auto flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.jpg" alt="" className="w-14 h-14 rounded-full object-cover ring-2 ring-[#f4d08f]" />
          <div className="flex-1">
            <h1 className="text-xl font-extrabold">AL-HASHIM</h1>
            <p className="text-[#f4d08f] text-sm">Espace parent</p>
          </div>
          {children && <button type="button" onClick={() => void logout()} className="text-sm px-3 py-1.5 rounded-full border border-white/30 cursor-pointer">Quitter</button>}
        </div>
      </header>

      <div className="max-w-md mx-auto px-4 -mt-10 space-y-3">
        {!ready && <Empty text="Chargement..." />}

        {ready && !children && (
          <form onSubmit={login} className="bg-white rounded-3xl p-6 shadow-lg space-y-4">
            <div>
              <p lang="ar" dir="rtl" className="text-center text-lg text-[#9a7420]">السلام عليكم</p>
              <h2 className="text-center text-lg font-extrabold">Suivez votre enfant</h2>
            </div>
            <label className="block text-sm font-bold">Numéro de téléphone
              <input type="tel" required autoComplete="tel" className={field} value={phone} onChange={(e) => setPhone(e.target.value)} />
            </label>
            <label className="block text-sm font-bold">PIN à 6 chiffres
              <input type="password" inputMode="numeric" maxLength={6} required className={`${field} tracking-[0.4em]`} value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))} />
            </label>
            {error && <p role="alert" className="text-rose-700 text-sm">{error}</p>}
            <button type="submit" disabled={busy} className="w-full py-3.5 rounded-2xl bg-[#07163f] text-[#f4d08f] font-bold disabled:opacity-50 cursor-pointer">{busy ? "Connexion..." : "Se connecter"}</button>
            <p className="text-xs text-center text-slate-500">Pas de PIN ? Demandez-le à l&apos;administration.</p>
          </form>
        )}

        {children?.length === 0 && <Empty text="Aucun enfant relié à ce numéro. Contactez l’administration." />}

        {child && children && (
          <>
            <div className="bg-white rounded-3xl p-4 shadow-lg">
              {children.length > 1 && (
                <div className="flex gap-2 overflow-x-auto mb-3">
                  {children.map((c, i) => <button key={c.id} type="button" aria-pressed={c.id === child.id} onClick={() => setSelected(i)} className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-bold cursor-pointer ${c.id === child.id ? "bg-[#f4d08f] text-[#07163f]" : "bg-slate-100 text-slate-600"}`}>{c.name}</button>)}
                </div>
              )}
              <div className="flex items-center gap-3">
                <div className="w-14 h-14 shrink-0 rounded-2xl bg-[#07163f] text-[#f4d08f] flex items-center justify-center text-lg font-extrabold">{child.name.split(" ").slice(0, 2).map((x) => x[0]).join("")}</div>
                <div><h2 className="font-extrabold leading-tight">{child.name}</h2><p className="text-sm text-slate-500">{child.formation}</p><p className="text-xs text-slate-400">{child.matricule}</p></div>
              </div>
            </div>
            <ChildView key={child.id} c={child} />
          </>
        )}
      </div>
    </main>
  );
}
