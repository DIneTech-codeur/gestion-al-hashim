"use client";

import React, { useState } from "react";
import { apiFetch } from "@/lib/transport";
import { BootstrapPayload, formatFCFA } from "@/lib/types";
import { monthPay } from "@/lib/payroll";

interface Props {
  data: BootstrapPayload;
  onRefresh: () => unknown;
  notify: (message: string) => void;
}

export default function PayrollTab({ data, onRefresh, notify }: Props) {
  const today = new Date().toISOString().slice(0, 10);
  const staff = data.staff.filter((s) => s.status !== "INACTIF");
  const [month, setMonth] = useState(today.slice(0, 7));
  const [staffId, setStaffId] = useState(staff[0]?.id || 0);
  const [date, setDate] = useState(today);
  const [status, setStatus] = useState("PRESENT");
  const [times, setTimes] = useState(["", "", "", ""]);
  const [busy, setBusy] = useState(false);

  // Le calcul commence au premier jour où un pointage a été saisi.
  const start = data.staffAttendance.filter((r) => r.punches).map((r) => r.date).sort()[0];

  const load = (id: number, day: string) => {
    const rec = data.staffAttendance.find((r) => r.staffId === id && r.date === day);
    const p = rec?.punches?.split(",") || [];
    setStaffId(id);
    setDate(day);
    setStatus(rec?.status || "PRESENT");
    setTimes([0, 1, 2, 3].map((i) => p[i] || ""));
  };

  const save = async () => {
    if (status === "PRESENT" && !times.some(Boolean)) return notify("Saisis au moins une heure.");
    setBusy(true);
    const res = await apiFetch("/api/staff", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ entity: "attendance", staffId, date, status, punches: times.join(","), arrivalTime: times[0] }),
    });
    setBusy(false);
    if (!res.ok) return notify("Enregistrement impossible.");
    notify("Pointage enregistré.");
    await onRefresh();
  };

  const field = "rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm";

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
        <div className="flex flex-wrap gap-2">
          <select className={field} value={staffId} onChange={(e) => load(Number(e.target.value), date)}>
            {staff.map((s) => <option key={s.id} value={s.id}>{s.firstName} {s.lastName}</option>)}
          </select>
          <input type="date" className={field} value={date} max={today} onChange={(e) => load(staffId, e.target.value)} />
          <select className={field} value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="PRESENT">Pointage</option>
            <option value="ABSENT">Absent sans motif</option>
            <option value="CONGE">Absence justifiée / congé</option>
          </select>
        </div>
        {status === "PRESENT" && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {["Arrivée matin", "Sortie matin", "Arrivée soir", "Sortie soir"].map((label, i) => (
              <label key={label} className="text-xs font-bold text-slate-600">
                {label}
                <input type="time" className={`${field} w-full mt-1`} value={times[i]}
                  onChange={(e) => setTimes(times.map((t, j) => (j === i ? e.target.value : t)))} />
              </label>
            ))}
          </div>
        )}
        <button type="button" disabled={busy || !staffId} onClick={save}
          className="rounded-xl bg-emerald-800 px-4 py-2 text-sm font-bold text-white disabled:opacity-50 cursor-pointer">
          Enregistrer
        </button>
      </div>

      <input type="month" className={field} value={month} onChange={(e) => setMonth(e.target.value)} />
      {!start && <p className="text-sm text-slate-500">Les retenues commencent au premier pointage enregistré.</p>}

      {staff.map((s) => {
        const records = data.staffAttendance.filter((r) => r.staffId === s.id);
        const from = start && s.hireDate > start ? s.hireDate : start || "9999";
        const pay = monthPay(s.salary, records, month, from, today);
        return (
          <details key={s.id} className="rounded-2xl border border-slate-200 bg-white p-4">
            <summary className="cursor-pointer text-sm">
              <span className="font-bold">{s.firstName} {s.lastName}</span> - Salaire {formatFCFA(s.salary)} - Retenues {formatFCFA(pay.deduction)} - <span className="font-bold">Net {formatFCFA(pay.net)}</span>
            </summary>
            <ul className="mt-3 space-y-1 text-xs text-slate-600">
              {pay.lines.map((l) => (
                <li key={l.date}>
                  {l.date.split("-").reverse().join("/")} : {l.minutes} min manquées, {formatFCFA(l.amount)}
                  {l.check && " - pointage à corriger"}
                </li>
              ))}
              {!pay.lines.length && <li>Aucune retenue.</li>}
            </ul>
          </details>
        );
      })}
    </div>
  );
}
