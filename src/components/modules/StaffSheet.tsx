"use client";

import React, { useState } from "react";
import { jsPDF } from "jspdf";
import { X } from "lucide-react";
import { BootstrapPayload, StaffMember, formatFCFA } from "@/lib/types";
import { monthPay } from "@/lib/payroll";

const fr = (date: string) => date.split("-").reverse().join("/");
const money = (n: number) => formatFCFA(n).replace(/\s/g, " ");

export default function StaffSheet({ data, member, onClose }: { data: BootstrapPayload; member: StaffMember; onClose: () => void }) {
  const [month, setMonth] = useState(new Date().toISOString().slice(0, 7));
  const isAdmin = data.user.role === "ADMIN";
  const records = data.staffAttendance.filter((r) => r.staffId === member.id);
  const monthly = records.filter((r) => r.date.startsWith(month));
  const pay = monthPay(member.salary, records, month);
  const classes = data.classGroups.filter((c) => c.teacherId === member.id || c.quranTeacherId === member.id);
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

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto">
        <div className="px-6 py-4 bg-emerald-950 text-white flex items-center justify-between">
          <h3 className="font-bold">Fiche du personnel</h3>
          <button type="button" aria-label="Fermer" onClick={onClose}><X className="w-5 h-5" /></button>
        </div>
        <div className="p-6 space-y-4 text-sm">
          <div className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/api/staff/photo?id=${member.id}`} alt="" className="w-16 h-16 rounded-xl object-cover bg-slate-100"
              onError={(e) => (e.currentTarget.style.visibility = "hidden")} />
            <div>
              <p className="font-bold text-base">{name}</p>
              <p className="text-slate-500">{member.staffCode} - {member.specialty}</p>
              <p className="text-slate-500">{member.phone}</p>
            </div>
          </div>
          <div>
            <p className="font-bold">Classes et élèves</p>
            {classes.map((c) => {
              const pupils = data.learners.filter((l) => l.classGroupId === c.id);
              return (
                <details key={c.id} className="mt-1">
                  <summary className="cursor-pointer">{c.name} ({pupils.length} élève(s))</summary>
                  <ul className="pl-5 list-disc text-slate-600">
                    {pupils.map((l) => <li key={l.id}>{l.firstName} {l.lastName}</li>)}
                  </ul>
                </details>
              );
            })}
            {!classes.length && <p className="text-slate-500">Aucune classe attribuée.</p>}
          </div>
          <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} className="rounded-xl border border-slate-300 px-3 py-2" />
          <p>Présent : <b>{count("PRESENT")}</b> - Retards : <b>{count("RETARD")}</b> - Absences : <b>{count("ABSENT")}</b></p>
          <ul className="text-xs text-slate-600 space-y-1">
            {pay.lines.map((l) => (
              <li key={l.date}>{fr(l.date)} - {l.label}{isAdmin && ` : ${formatFCFA(l.amount)}`}</li>
            ))}
          </ul>
          {isAdmin && (
            <>
              <p>Salaire : {formatFCFA(member.salary)} - Retenues : {formatFCFA(pay.deduction)}</p>
              <p className="text-lg font-bold">Net à payer : {formatFCFA(pay.net)}</p>
              <button type="button" onClick={print} className="rounded-xl bg-emerald-800 px-4 py-2 text-white font-bold cursor-pointer">
                Imprimer la fiche de paie
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
