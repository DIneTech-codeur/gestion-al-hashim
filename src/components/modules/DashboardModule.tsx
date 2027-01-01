"use client";

import React, { useState } from "react";
import { Search, UserPlus, Wallet, CheckSquare, ChevronRight } from "lucide-react";
import { BootstrapPayload, computeLearnerFinance } from "@/lib/types";
import { AppModule, ACTION_PERMISSIONS } from "@/lib/permissions";

interface DashboardProps {
  data: BootstrapPayload;
  onNavigate: (mod: AppModule, create?: boolean) => void;
  onOpenLearner: (id: number) => void;
}

// Minuscules sans accents, pour trouver "Aïcha" en tapant "aicha"
const clean = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export default function DashboardModule({ data, onNavigate, onOpenLearner }: DashboardProps) {
  const { user, settings, formations, learners, payments, learnerAttendance } = data;
  const role = user.role;
  const [query, setQuery] = useState("");

  const current = learners.filter((l) => !l.isArchived);
  const active = current.filter((l) => l.status === "ACTIF");

  const words = clean(query).split(/\s+/).filter(Boolean);
  const results = words.length
    ? current.filter((l) => {
        const hay = clean(`${l.firstName} ${l.lastName} ${l.matricule} ${l.guardianPhone}`);
        return words.every((w) => hay.includes(w));
      })
    : [];

  const actions = [
    { label: "Nouvel élève", icon: UserPlus, show: ACTION_PERMISSIONS.createOrEditLearner(role), run: () => onNavigate("APPRENANTS", true) },
    { label: "Paiement", icon: Wallet, show: ACTION_PERMISSIONS.recordPaymentsAndTransactions(role), run: () => onNavigate("FINANCES", true) },
    { label: "Présence", icon: CheckSquare, show: ACTION_PERMISSIONS.recordAttendance(role), run: () => onNavigate("PRESENCES") },
  ].filter((a) => a.show);

  const today = new Date().toISOString().slice(0, 10);
  const presentToday = new Set(
    learnerAttendance
      .filter((a) => a.date === today && (a.status === "PRESENT" || a.status === "RETARD"))
      .map((a) => a.learnerId)
  ).size;

  const stats: { label: string; value: number | string }[] = [{ label: "Élèves", value: active.length }];
  if (ACTION_PERMISSIONS.recordAttendance(role)) {
    stats.push({ label: "Présents aujourd’hui", value: presentToday });
  }
  if (ACTION_PERMISSIONS.recordPaymentsAndTransactions(role)) {
    const unpaid = active.filter(
      (l) =>
        computeLearnerFinance(
          l,
          payments.filter((p) => p.learnerId === l.id),
          settings,
          formations.find((f) => f.id === l.formationId)
        ).remainingDue > 0
    ).length;
    stats.push({ label: "Impayés", value: unpaid });

    const month = today.slice(0, 7);
    const collected = payments
      .filter((p) => p.paymentDate.startsWith(month))
      .reduce((sum, p) => sum + p.amount, 0);
    stats.push({ label: "Encaissé ce mois (FCFA)", value: collected.toLocaleString("fr-FR") });
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div>
        <label htmlFor="home-search" className="block text-sm font-bold text-slate-700 mb-2">
          Chercher un élève
        </label>
        <div className="relative">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
          <input
            id="home-search"
            type="search"
            autoComplete="off"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Nom, matricule ou numéro du parent"
            className="w-full pl-12 pr-4 py-4 rounded-2xl border border-slate-300 bg-white text-base shadow-sm focus:outline-none focus:ring-2 focus:ring-emerald-800"
          />
        </div>

        {words.length > 0 && (
          <ul className="mt-2 rounded-2xl border border-slate-200 bg-white divide-y divide-slate-100 overflow-hidden">
            {results.slice(0, 8).map((l) => (
              <li key={l.id}>
                <button type="button" onClick={() => onOpenLearner(l.id)} className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left hover:bg-emerald-50 cursor-pointer">
                  <span>
                    <span className="block text-sm font-bold text-slate-900">{l.firstName} {l.lastName}</span>
                    <span className="block text-xs text-slate-500">{l.matricule}</span>
                  </span>
                  <ChevronRight className="w-4 h-4 text-slate-400" />
                </button>
              </li>
            ))}
            {results.length === 0 && <li className="px-4 py-3 text-sm text-slate-500">Aucun élève trouvé. Vérifiez l’orthographe.</li>}
            {results.length > 8 && <li className="px-4 py-3 text-xs text-slate-500">{results.length - 8} autres. Précisez le nom.</li>}
          </ul>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-flow-col sm:auto-cols-fr sm:grid-cols-none gap-3">
        {actions.map(({ label, icon: Icon, run }) => (
          <button key={label} type="button" onClick={run} className="flex sm:flex-col items-center sm:justify-center gap-3 p-5 rounded-2xl bg-emerald-950 text-white hover:bg-emerald-900 cursor-pointer">
            <Icon className="w-8 h-8 text-[#f4d18f]" />
            <span className="text-base font-extrabold">{label}</span>
          </button>
        ))}
      </div>

      <dl className="grid grid-cols-2 sm:grid-flow-col sm:auto-cols-fr sm:grid-cols-none gap-px overflow-hidden rounded-2xl border border-slate-200 bg-slate-200">
        {stats.map((s) => (
          <div key={s.label} className="flex flex-col-reverse bg-white p-4 text-center">
            <dt className="text-xs text-slate-500">{s.label}</dt>
            <dd className="text-2xl font-extrabold text-slate-900">{s.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
