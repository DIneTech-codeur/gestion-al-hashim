"use client";

import React, { useState } from "react";
import { jsPDF } from "jspdf";
import { X } from "lucide-react";
import { BootstrapPayload, StaffMember, formatFCFA } from "@/lib/types";
import { firstScan, monthPay } from "@/lib/payroll";

const fr = (date: string) => date.split("-").reverse().join("/");
const money = (n: number) => formatFCFA(n).replace(/\s/g, " ");

export default function StaffSheet({ data, member, onClose }: { data: BootstrapPayload; member: StaffMember; onClose: () => void }) {
  const [month, setMonth] = useState(new Date().toISOString().slice(0, 7));
  const isAdmin = data.user.role === "ADMIN";
  const records = data.staffAttendance.filter((r) => r.staffId === member.id);
  const monthly = records.filter((r) => r.date.startsWith(month));
  const start = firstScan(data.staffAttendance);
  const pay = monthPay(member.salary, records, month, start && member.hireDate > start ? member.hireDate : start);
  const classes = data.classGroups.filter((c) => c.teacherId === member.id || c.quranTeacherId === member.id || (member.classIds || "").split(",").map(Number).includes(c.id));
  const count = (s: string) => monthly.filter((r) => r.status === s).length;
  const name = `${member.firstName} ${member.lastName}`;

  const print = () => {
    const doc = new jsPDF();
    let y = 20;
    const line = (text: string, size = 11) => {
      if (y > 280) { doc.addPage(); y = 20; }
      doc.setFontSize(size);
      doc.text(text, 15, y);
      y += size * 0.65;
    };
    line("AL-HASHIM - Fiche de paie", 16);
    line(`Mois : ${month.split("-").reverse().join("/")}`);
    line(`${name} (${member.staffCode})`);
    line(`Salaire de base : ${money(member.salary)}`);
    pay.lines.forEach((l) => line(`${fr(l.date)} - ${l.label.slice(0, 60)} : ${money(l.amount)}`, 10));
    line(`Total des retenues : ${money(pay.deduction)}`);
    line(`Net à payer : ${money(pay.net)}`, 14);
    y += 12;
    line("Signature de la direction                                Signature de l'agent");
    doc.save(`paie-${member.staffCode}-${month}.pdf`);
  };

  const card = "rounded-2xl border border-slate-200 bg-white p-4";
  const title = "text-xs font-bold uppercase tracking-wide text-slate-500 mb-2";

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-slate-100 rounded-3xl shadow-2xl max-w-2xl w-full max-h-[92vh] overflow-y-auto">
        <div className="bg-emerald-950 text-white p-6 flex items-center gap-4">
          <div className="relative w-20 h-20 shrink-0 rounded-2xl bg-amber-200 text-emerald-950 flex items-center justify-center text-2xl font-bold overflow-hidden">
            {member.firstName.charAt(0)}{member.lastName.charAt(0)}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/api/staff/photo?id=${member.id}`} alt="" className="absolute inset-0 w-full h-full object-cover"
              onError={(e) => (e.currentTarget.style.display = "none")} />
          </div>
          <div className="flex-1 min-w-0">
            <h3 className="text-xl font-bold">{name}</h3>
            <p className="text-amber-300 text-sm font-semibold">{member.specialty}</p>
            <p className="text-white/70 text-xs">{member.staffCode} - {member.phone}</p>
          </div>
          <button type="button" aria-label="Fermer" onClick={onClose} className="self-start cursor-pointer"><X className="w-5 h-5" /></button>
        </div>

        <div className="p-4 sm:p-6 space-y-4 text-sm">
          <div className="flex items-center justify-between gap-2">
            <p className="font-bold">Suivi du mois</p>
            <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} className="rounded-xl border border-slate-300 bg-white px-3 py-2" />
          </div>

          <div className="grid grid-cols-3 gap-2">
            {([["Présences", "PRESENT", "text-green-700"], ["Retards", "RETARD", "text-amber-600"], ["Absences", "ABSENT", "text-red-600"]] as const).map(([label, status, color]) => (
              <div key={status} className={`${card} text-center`}>
                <p className={`text-2xl font-bold ${color}`}>{count(status)}</p>
                <p className="text-xs text-slate-500">{label}</p>
              </div>
            ))}
          </div>

          {isAdmin && (
            <div className={card}>
              <p className={title}>Paie</p>
              <div className="flex justify-between py-1"><span>Salaire de base</span><b>{formatFCFA(member.salary)}</b></div>
              <div className="flex justify-between py-1 text-red-600"><span>Retenues</span><b>- {formatFCFA(pay.deduction)}</b></div>
              <div className="mt-2 flex justify-between items-center rounded-xl bg-emerald-950 px-4 py-3 text-white">
                <span>Net à payer</span><b className="text-xl text-amber-300">{formatFCFA(pay.net)}</b>
              </div>
            </div>
          )}

          {pay.lines.length > 0 && (
            <div className={card}>
              <p className={title}>Retards et absences</p>
              {pay.lines.map((l) => (
                <div key={l.date} className="flex justify-between gap-2 border-t border-slate-100 py-1.5 text-xs">
                  <span><b>{fr(l.date)}</b> - {l.label}</span>
                  {isAdmin && <span>{formatFCFA(l.amount)}</span>}
                </div>
              ))}
            </div>
          )}

          <div className={card}>
            <p className={title}>Classes et élèves</p>
            {classes.map((c) => {
              const pupils = data.learners.filter((l) => l.classGroupId === c.id);
              return (
                <details key={c.id} className="rounded-xl bg-slate-50 px-3 py-2 mt-1">
                  <summary className="cursor-pointer font-semibold">{c.name} - {pupils.length} élève(s)</summary>
                  <ul className="pl-5 mt-1 list-disc text-slate-600">
                    {pupils.map((l) => <li key={l.id}>{l.firstName} {l.lastName}</li>)}
                  </ul>
                </details>
              );
            })}
            {!classes.length && <p className="text-slate-500">Aucune classe attribuée.</p>}
          </div>

          {isAdmin && (
            <button type="button" onClick={print} className="w-full rounded-xl bg-emerald-800 py-3 text-white font-bold cursor-pointer">
              Imprimer la fiche de paie
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
