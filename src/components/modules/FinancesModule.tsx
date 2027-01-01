"use client";
import CancelledReceipts from "./CancelledReceipts";

import { apiFetch } from "@/lib/transport";

import React, { useState, useMemo } from "react";
import {
  Wallet,
  Plus,
  FileDown,
  Printer,
  AlertCircle,
  TrendingUp,
  BarChart3,
  Settings2,
  Search,
  Percent,
  Trash2,
  X,
  Download,
} from "lucide-react";
import {
  BootstrapPayload,
  Learner,
  computeLearnerFinance,
  formatFCFA,
  PAYMENT_METHOD_LABELS,
  PAYMENT_TYPE_LABELS,
} from "@/lib/types";
import { ACTION_PERMISSIONS } from "@/lib/permissions";
import {
  ConfirmDialog,
  DemoBadge,
  PaginationBar,
  exportRowsToCsv,
} from "../ui/SharedUi";
import {
  generateFinancialReportPdf,
  generatePaymentReceiptPdf,
} from "@/lib/pdf-generator";

interface FinancesProps {
  data: BootstrapPayload;
  openOnMount?: boolean;
  onRefresh: () => Promise<void>;
  notify: (msg: string, type?: "success" | "error") => void;
}

// Numéros béninois : 10 chiffres commençant par 01, précédés de 229.
function whatsapp(phone: string) {
  let n = phone.replace(/\D/g, "").replace(/^00/, "");
  if (n.startsWith("229") && n.length >= 11) n = n.slice(3);
  else if (n.length > 10) return n;
  return "229" + (n.length === 8 ? "01" + n : n);
}

export default function FinancesModule({
  openOnMount = false,
  data,
  onRefresh,
  notify,
}: FinancesProps) {
  const {
    user,
    settings,
    allFormationsCatalog,
    learners,
    payments,
    financialTransactions,
  } = data;

  const role = user.role;
  const canRecord = ACTION_PERMISSIONS.recordPaymentsAndTransactions(role);
  const canUpdateTariffs = ACTION_PERMISSIONS.updateTariffs(role);
  const canGrantDiscount = ACTION_PERMISSIONS.grantLearnerDiscount(role);

  const [tab, setTab] = useState<
    "PAYMENTS" | "UNPAID" | "TREASURY" | "REPORTS" | "TARIFFS"
  >("PAYMENTS");

  const [search, setSearch] = useState("");
  const [unpaidFilter, setUnpaidFilter] = useState<"ALL" | "UNPAID_ONLY" | "SOLDE">(
    "ALL"
  );
  const [page, setPage] = useState(1);
  const pageSize = 8;

  // Modal nouveau paiement
  const [payModal, setPayModal] = useState(openOnMount && canRecord);
  const [payForm, setPayForm] = useState({
    learnerId: learners.find(l => !l.isArchived)?.id || 0,
    paymentType: "TRANCHE_1",
    amount: settings.tranche1Amount || 120000,
    paymentMethod: "ESPECES",
    paymentDate: new Date().toISOString().slice(0, 10),
    reference: "",
    notes: "",
  });

  // Modal remise direction
  const [discountLearner, setDiscountLearner] = useState<Learner | null>(null);
  const [discountVal, setDiscountVal] = useState(0);
  const [discountReason, setDiscountReason] = useState("");

  // Modal Recette / Dépense
  const [txModal, setTxModal] = useState(false);
  const [txForm, setTxForm] = useState({
    type: "DEPENSE" as "RECETTE" | "DEPENSE",
    category: "RESTAURATION",
    label: "",
    amount: 0,
    transactionDate: new Date().toISOString().slice(0, 10),
    paymentMethod: "ESPECES",
    beneficiaryOrPayer: "",
    notes: "",
  });

  // Rapports journaliers / mensuels / annuels
  const todayStr = new Date().toISOString().slice(0, 10);
  const [reportScope, setReportScope] = useState<"DAILY" | "MONTHLY" | "ANNUAL">(
    "MONTHLY"
  );
  const [selectedDay, setSelectedDay] = useState(todayStr);
  const [selectedMonth, setSelectedMonth] = useState(todayStr.slice(0, 7));
  const [selectedYear, setSelectedYear] = useState(todayStr.slice(0, 4));

  // Grille tarifaire (Admin)
  const [tariffForm, setTariffForm] = useState({
    registrationFee: settings.registrationFee,
    annualTuitionFee: settings.annualTuitionFee,
    tranche1Amount: settings.tranche1Amount,
    tranche2Amount: settings.tranche2Amount,
    tranche3Amount: settings.tranche3Amount,
    syncFormationsAnnualFee: true,
  });

  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<{
    entity: "payment" | "transaction";
    id: number;
    label: string;
  } | null>(null);

  const formationMap = useMemo(
    () => new Map(allFormationsCatalog.map((f) => [f.id, f])),
    [allFormationsCatalog]
  );
  const learnerMap = useMemo(
    () => new Map(learners.map((l) => [l.id, l])),
    [learners]
  );

  // Calcul financier individuel complet pour tous les apprenants non archivés
  const learnerAccounts = useMemo(() => {
    return learners
      .filter((l) => !l.isArchived)
      .map((l) => {
        const lPays = payments.filter((p) => p.learnerId === l.id);
        const f = formationMap.get(l.formationId);
        const summary = computeLearnerFinance(l, lPays, settings, f);
        return { learner: l, formation: f, payments: lPays, summary };
      });
  }, [learners, payments, formationMap, settings]);

  const totalUnpaidGlobal = useMemo(
    () =>
      learnerAccounts
        .filter((a) => a.learner.status === "ACTIF")
        .reduce((s, a) => s + a.summary.remainingDue, 0),
    [learnerAccounts]
  );

  const filteredPayments = useMemo(() => {
    if (!search.trim()) return payments;
    const q = search.toLowerCase();
    return payments.filter((p) => {
      const l = learnerMap.get(p.learnerId);
      const hay = `${p.receiptNumber} ${p.paymentType} ${l?.matricule || ""} ${l?.firstName || ""} ${l?.lastName || ""}`.toLowerCase();
      return hay.includes(q);
    });
  }, [payments, search, learnerMap]);

  const paginatedPayments = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filteredPayments.slice(start, start + pageSize);
  }, [filteredPayments, page]);

  const filteredAccounts = useMemo(() => {
    return learnerAccounts.filter((item) => {
      if (unpaidFilter === "UNPAID_ONLY" && item.summary.remainingDue <= 0)
        return false;
      if (unpaidFilter === "SOLDE" && item.summary.remainingDue > 0)
        return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const hay = `${item.learner.matricule} ${item.learner.firstName} ${item.learner.lastName} ${item.learner.guardianPhone}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [learnerAccounts, unpaidFilter, search]);

  // Données filtrées pour le Rapport Financier (Journalier, Mensuel ou Annuel)
  const reportPrefix =
    reportScope === "DAILY"
      ? selectedDay
      : reportScope === "MONTHLY"
      ? selectedMonth
      : selectedYear;

  const reportPayments = useMemo(
    () => payments.filter((p) => p.paymentDate.startsWith(reportPrefix)),
    [payments, reportPrefix]
  );
  const reportTransactions = useMemo(
    () =>
      financialTransactions.filter((t) =>
        t.transactionDate.startsWith(reportPrefix)
      ),
    [financialTransactions, reportPrefix]
  );

  const reportPeriodLabel =
    reportScope === "DAILY"
      ? `Journalier du ${selectedDay}`
      : reportScope === "MONTHLY"
      ? `Mensuel (${selectedMonth})`
      : `Annuel (${selectedYear})`;

  function handleSelectPaymentType(type: string) {
    let defaultAmt = settings.tranche1Amount;
    if (type === "INSCRIPTION" || type === "REINSCRIPTION") {
      defaultAmt = type === "REINSCRIPTION" ? settings.reinscriptionFee : settings.registrationFee;
    } else if (type === "TRANCHE_1") {
      defaultAmt = settings.tranche1Amount;
    } else if (type === "TRANCHE_2") {
      defaultAmt = settings.tranche2Amount;
    } else if (type === "TRANCHE_3") {
      defaultAmt = settings.tranche3Amount;
    } else if (type === "SCOLARITE_GLOBALE") {
      defaultAmt = settings.annualTuitionFee;
    }
    setPayForm((prev) => ({
      ...prev,
      paymentType: type,
      amount: defaultAmt,
    }));
  }

  async function submitPayment(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await apiFetch("/api/finances", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ entity: "payment", ...payForm }),
      });
      const j = await res.json();
      if (!res.ok) {
        notify(j.error || "Erreur paiement.", "error");
        setSaving(false);
        return;
      }
      notify(
        `Paiement enregistré ! Reçu N° ${j.payment.receiptNumber} prêt au téléchargement.`
      );
      setPayModal(false);
      await onRefresh();
    } catch {
      notify("Erreur réseau.", "error");
    } finally {
      setSaving(false);
    }
  }

  async function submitDiscount(e: React.FormEvent) {
    e.preventDefault();
    if (!discountLearner) return;
    setSaving(true);
    try {
      const res = await apiFetch("/api/learners", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: discountLearner.id,
          action: "UPDATE_DISCOUNT",
          discountAmount: discountVal,
          discountReason,
        }),
      });
      const j = await res.json();
      if (!res.ok) {
        notify(j.error || "Erreur remise.", "error");
        setSaving(false);
        return;
      }
      notify(
        `Remise de ${formatFCFA(discountVal)} appliquée à ${discountLearner.matricule}.`
      );
      setDiscountLearner(null);
      await onRefresh();
    } catch {
      notify("Erreur réseau.", "error");
    } finally {
      setSaving(false);
    }
  }

  async function submitTransaction(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await apiFetch("/api/finances", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ entity: "transaction", ...txForm }),
      });
      const j = await res.json();
      if (!res.ok) {
        notify(j.error || "Erreur écriture comptable.", "error");
        setSaving(false);
        return;
      }
      notify(`Écriture ${j.transaction.reference} enregistrée.`);
      setTxModal(false);
      await onRefresh();
    } catch {
      notify("Erreur réseau.", "error");
    } finally {
      setSaving(false);
    }
  }

  async function submitTariffs(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await apiFetch("/api/finances", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(tariffForm),
      });
      const j = await res.json();
      if (!res.ok) {
        notify(j.error || "Modification refusée.", "error");
        setSaving(false);
        return;
      }
      notify("Paramètres tarifaires officiels mis à jour avec succès.");
      await onRefresh();
    } catch {
      notify("Erreur réseau.", "error");
    } finally {
      setSaving(false);
    }
  }

  async function confirmCancelEntry() {
    if (!deleteTarget) return;
    let reason = "";
    if (deleteTarget.entity !== "transaction") {
      reason = window.prompt("Motif de l'annulation du reçu :")?.trim() || "";
      if (reason.length < 3) return notify("Motif obligatoire pour annuler un reçu.", "error");
    }
    setSaving(true);
    try {
      const res = await apiFetch(
        `/api/finances?entity=${deleteTarget.entity}&id=${deleteTarget.id}&reason=${encodeURIComponent(reason)}`,
        { method: "DELETE" }
      );
      if (!res.ok) {
        const j = await res.json();
        notify(j.error || "Annulation refusée.", "error");
        setSaving(false);
        return;
      }
      notify("Écriture comptable annulée et tracée dans le journal d'audit.");
      setDeleteTarget(null);
      await onRefresh();
    } catch {
      notify("Erreur réseau.", "error");
    } finally {
      setSaving(false);
    }
  }

  const totalTuitionCollected = payments.reduce((s, p) => s + p.amount, 0);
  const totalOtherIncome = financialTransactions
    .filter((t) => t.type === "RECETTE")
    .reduce((s, t) => s + t.amount, 0);
  const totalExpenses = financialTransactions
    .filter((t) => t.type === "DEPENSE")
    .reduce((s, t) => s + t.amount, 0);

  return (
    <div className="space-y-6">
      {/* Cartes financières synthétiques */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs">
          <div className="text-xs font-bold uppercase text-slate-500">
            Encaissements Scolarité
          </div>
          <div className="text-2xl font-extrabold text-emerald-800 mt-2">
            {formatFCFA(totalTuitionCollected)}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            {payments.length} reçu(s) émis
          </div>
        </div>
        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs">
          <div className="text-xs font-bold uppercase text-slate-500">
            Recettes Globales (Caisse)
          </div>
          <div className="text-2xl font-extrabold text-slate-900 mt-2">
            {formatFCFA(totalTuitionCollected + totalOtherIncome)}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            Dont {formatFCFA(totalOtherIncome)} hors scolarité
          </div>
        </div>
        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs">
          <div className="text-xs font-bold uppercase text-slate-500">
            Dépenses Cumulées
          </div>
          <div className="text-2xl font-extrabold text-rose-700 mt-2">
            {formatFCFA(totalExpenses)}
          </div>
          <div className="text-xs text-emerald-700 font-semibold mt-1">
            Solde net :{" "}
            {formatFCFA(
              totalTuitionCollected + totalOtherIncome - totalExpenses
            )}
          </div>
        </div>
        <div className="bg-white rounded-2xl p-5 border border-amber-200 bg-amber-50/40 shadow-xs">
          <div className="text-xs font-bold uppercase text-amber-800">
            Impayés Apprenants Actifs
          </div>
          <div className="text-2xl font-extrabold text-amber-800 mt-2">
            {formatFCFA(totalUnpaidGlobal)}
          </div>
          <div className="text-xs text-amber-700 mt-1">
            Inscription {formatFCFA(settings.registrationFee)} | Annuel{" "}
            {formatFCFA(settings.annualTuitionFee)}
          </div>
        </div>
      </div>

      {/* Navigation financière */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {[
            { id: "PAYMENTS", label: "Paiements & Reçus PDF", icon: Wallet },
            {
              id: "UNPAID",
              label: "Suivi Individuel & Impayés",
              icon: AlertCircle,
            },
            { id: "TREASURY", label: "Recettes & Dépenses", icon: TrendingUp },
            { id: "REPORTS", label: "Rapports Financiers", icon: BarChart3 },
            { id: "TARIFFS", label: "Grille Tarifaire", icon: Settings2 },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setTab(item.id as typeof tab);
                  setPage(1);
                }}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                  tab === item.id
                    ? "bg-emerald-800 text-white"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                <Icon className="w-4 h-4" />
                {item.label}
              </button>
            );
          })}
        </div>

        {canRecord && (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setPayForm({
                  ...payForm,
                  learnerId: learners.find((l) => !l.isArchived)?.id || 0,
                  paymentDate: new Date().toISOString().slice(0, 10),
                });
                setPayModal(true);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-bold shadow cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Encaisser Scolarité
            </button>
            <button
              type="button"
              onClick={() => setTxModal(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shadow cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Recette / Dépense
            </button>
          </div>
        )}
      </div>

      {/* ONGLET 1 : PAIEMENTS & REÇUS PDF */}
      {tab === "PAYMENTS" && <CancelledReceipts refresh={payments.length} />}

      {tab === "PAYMENTS" && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Rechercher par N° de reçu, matricule ou nom..."
                className="w-full pl-10 pr-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <button
              type="button"
              onClick={() =>
                exportRowsToCsv(
                  `Paiements_AL_HASHIM_${todayStr}.csv`,
                  [
                    "Reçu",
                    "Date",
                    "Matricule",
                    "Apprenant",
                    "Type",
                    "Montant FCFA",
                    "Mode",
                    "Enregistré par",
                  ],
                  filteredPayments.map((p) => {
                    const l = learnerMap.get(p.learnerId);
                    return [
                      p.receiptNumber,
                      p.paymentDate,
                      l?.matricule || "",
                      l ? `${l.lastName} ${l.firstName}` : "",
                      p.paymentType,
                      p.amount,
                      p.paymentMethod,
                      p.recordedBy,
                    ];
                  })
                )
              }
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              Export CSV
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase text-slate-600">
                  <th className="py-3 px-4">N° Reçu & Date</th>
                  <th className="py-3 px-4">Apprenant</th>
                  <th className="py-3 px-4">Nature du Paiement</th>
                  <th className="py-3 px-4">Montant</th>
                  <th className="py-3 px-4">Mode</th>
                  <th className="py-3 px-4 text-right">Reçu PDF</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {paginatedPayments.map((p) => {
                  const l = learnerMap.get(p.learnerId);
                  const f = l ? formationMap.get(l.formationId) : undefined;
                  const allLPays = payments.filter(
                    (x) => x.learnerId === p.learnerId
                  );
                  return (
                    <tr key={p.id} className="hover:bg-slate-50">
                      <td className="py-3 px-4">
                        <div className="font-mono text-xs font-bold text-emerald-800">
                          {p.receiptNumber}
                          <DemoBadge isDemo={p.isDemo} />
                        </div>
                        <div className="text-xs text-slate-500">
                          {p.paymentDate}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-bold text-xs text-slate-900">
                          {l
                            ? `${l.lastName.toUpperCase()} ${l.firstName}`
                            : `#${p.learnerId}`}
                        </div>
                        <div className="text-xs text-slate-500">
                          {l?.matricule}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs font-semibold text-slate-700">
                        {PAYMENT_TYPE_LABELS[p.paymentType] || p.paymentType}
                        {p.notes && (
                          <div className="text-[11px] font-normal text-slate-500">
                            {p.notes}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 font-extrabold text-emerald-800 text-xs">
                        {formatFCFA(p.amount)}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600">
                        {p.paymentMethod}
                        {p.reference && (
                          <div className="text-[10px] font-mono text-slate-400">
                            {p.reference}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center justify-end gap-1.5">
                          {l && (
                            <>
                              <button
                                type="button"
                                title="Télécharger Reçu PDF"
                                onClick={() =>
                                  generatePaymentReceiptPdf({
                                    payment: p,
                                    learner: l,
                                    formation: f,
                                    allLearnerPayments: allLPays,
                                    settings,
                                    mode: "download",
                                  })
                                }
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 text-emerald-800 hover:bg-emerald-100 text-xs font-bold cursor-pointer"
                              >
                                <FileDown className="w-3.5 h-3.5" />
                                PDF
                              </button>
                              <button
                                type="button"
                                title="Imprimer Reçu"
                                onClick={() =>
                                  generatePaymentReceiptPdf({
                                    payment: p,
                                    learner: l,
                                    formation: f,
                                    allLearnerPayments: allLPays,
                                    settings,
                                    mode: "print",
                                  })
                                }
                                className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer"
                              >
                                <Printer className="w-4 h-4" />
                              </button>
                            </>
                          )}
                          {l && (
                            <button
                              type="button"
                              title="Envoyer par WhatsApp"
                              onClick={() => {
                                const share = Boolean(navigator.canShare?.({ files: [new File([""], "r.pdf", { type: "application/pdf" })] }));
                                if (!share) window.open(`https://wa.me/${whatsapp(l.guardianPhone)}?text=${encodeURIComponent(`Assalamou alaykoum. Voici le reçu ${p.receiptNumber} de ${formatFCFA(p.amount)} pour ${l.firstName} ${l.lastName}. Centre AL HASHIM`)}`, "_blank");
                                generatePaymentReceiptPdf({ payment: p, learner: l, formation: f, allLearnerPayments: allLPays, settings, mode: share ? "share" : "download" });
                              }}
                              className="px-2 py-1 rounded-lg border border-emerald-700 text-emerald-700 text-[11px] font-bold cursor-pointer"
                            >
                              WhatsApp
                            </button>
                          )}
                          {role === "ADMIN" && (
                            <button
                              type="button"
                              title="Annuler le reçu (Admin)"
                              onClick={() =>
                                setDeleteTarget({
                                  entity: "payment",
                                  id: p.id,
                                  label: p.receiptNumber,
                                })
                              }
                              className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {paginatedPayments.length === 0 && (
                  <tr>
                    <td
                      colSpan={6}
                      className="py-8 text-center text-sm text-slate-500"
                    >
                      Aucun paiement trouvé.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <PaginationBar
            currentPage={page}
            totalItems={filteredPayments.length}
            pageSize={pageSize}
            onPageChange={setPage}
          />
        </div>
      )}

      {/* ONGLET 2 : HISTORIQUE FINANCIER INDIVIDUEL, IMPAYÉS & REMISES */}
      {tab === "UNPAID" && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[240px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filtrer un compte apprenant..."
                className="w-full pl-10 pr-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div className="flex gap-2">
              {[
                { id: "ALL", label: "Tous les dossiers" },
                { id: "UNPAID_ONLY", label: "Impayés uniquement" },
                { id: "SOLDE", label: "Soldés à 100%" },
              ].map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setUnpaidFilter(b.id as typeof unpaidFilter)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                    unpaidFilter === b.id
                      ? "bg-amber-600 text-white"
                      : "bg-slate-100 text-slate-700"
                  }`}
                >
                  {b.label}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase text-slate-600">
                  <th className="py-3 px-4">Apprenant & Tuteur</th>
                  <th className="py-3 px-4">Total Net Exigible</th>
                  <th className="py-3 px-4">Tranches Couvertes</th>
                  <th className="py-3 px-4">Payé</th>
                  <th className="py-3 px-4">Reste Dû (Impayé)</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {filteredAccounts.map(({ learner: l, summary: s }) => (
                  <tr key={l.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4">
                      <div className="font-bold text-xs text-slate-900">
                        {l.lastName.toUpperCase()} {l.firstName}
                        <DemoBadge isDemo={l.isDemo} />
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {l.matricule} • Tuteur: {l.guardianPhone}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs">
                      <div className="font-bold text-slate-800">
                        {formatFCFA(s.totalDue)}
                      </div>
                      {s.discount > 0 && (
                        <div className="text-[11px] text-emerald-700 font-semibold">
                          Remise : -{formatFCFA(s.discount)}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 text-[11px] text-slate-600 space-y-0.5">
                      <div>
                        Insc. : {formatFCFA(s.registrationPaid)} /{" "}
                        {formatFCFA(s.registrationDue)}
                      </div>
                      <div>
                        T1: {formatFCFA(s.tranche1Covered)} | T2:{" "}
                        {formatFCFA(s.tranche2Covered)} | T3:{" "}
                        {formatFCFA(s.tranche3Covered)}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs font-bold text-emerald-700">
                      {formatFCFA(s.totalPaid)}
                    </td>
                    <td className="py-3 px-4">
                      {s.remainingDue === 0 ? (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold">
                          Soldé
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 text-xs font-extrabold">
                          {formatFCFA(s.remainingDue)}
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {s.remainingDue > 0 && l.guardianPhone && (
                          <a
                            href={`https://wa.me/${whatsapp(l.guardianPhone)}?text=${encodeURIComponent(`Assalamou alaykoum ${l.guardianName}. Sauf erreur de notre part, il reste ${formatFCFA(s.remainingDue)} à régler pour la scolarité de ${l.firstName} ${l.lastName}. Merci. Centre AL HASHIM`)}`}
                            target="_blank"
                            rel="noreferrer"
                            className="px-2.5 py-1 rounded-lg border border-emerald-700 text-emerald-700 text-xs font-bold"
                          >
                            Relancer
                          </a>
                        )}
                        {s.remainingDue > 0 && canRecord && (
                          <button
                            type="button"
                            onClick={() => {
                              setPayForm({
                                ...payForm,
                                learnerId: l.id,
                                amount: Math.min(
                                  s.remainingDue,
                                  settings.tranche1Amount
                                ),
                              });
                              setPayModal(true);
                            }}
                            className="px-2.5 py-1 rounded-lg bg-emerald-800 text-white text-xs font-bold cursor-pointer"
                          >
                            Régler
                          </button>
                        )}
                        {canGrantDiscount && (
                          <button
                            type="button"
                            title="Remise autorisée par la Direction"
                            onClick={() => {
                              setDiscountLearner(l);
                              setDiscountVal(l.discountAmount || 0);
                              setDiscountReason(l.discountReason || "");
                            }}
                            className="p-1.5 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100 cursor-pointer"
                          >
                            <Percent className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ONGLET 3 : RECETTES & DÉPENSES */}
      {tab === "TREASURY" && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase text-slate-600">
                  <th className="py-3 px-4">Référence & Date</th>
                  <th className="py-3 px-4">Type & Catégorie</th>
                  <th className="py-3 px-4">Libellé / Tiers</th>
                  <th className="py-3 px-4">Montant</th>
                  {role === "ADMIN" && (
                    <th className="py-3 px-4 text-right">Action</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {financialTransactions.map((t) => (
                  <tr key={t.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4">
                      <div className="font-mono text-xs font-bold text-slate-800">
                        {t.reference}
                        <DemoBadge isDemo={t.isDemo} />
                      </div>
                      <div className="text-xs text-slate-500">
                        {t.transactionDate}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                          t.type === "RECETTE"
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-rose-100 text-rose-800"
                        }`}
                      >
                        {t.type}
                      </span>
                      <div className="text-xs text-slate-500 mt-0.5">
                        {t.category}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs">
                      <div className="font-semibold text-slate-900">
                        {t.label}
                      </div>
                      {t.beneficiaryOrPayer && (
                        <div className="text-slate-500">
                          Tiers : {t.beneficiaryOrPayer} ({t.paymentMethod})
                        </div>
                      )}
                    </td>
                    <td
                      className={`py-3 px-4 text-xs font-extrabold ${
                        t.type === "RECETTE"
                          ? "text-emerald-700"
                          : "text-rose-700"
                      }`}
                    >
                      {t.type === "RECETTE" ? "+" : "-"}
                      {formatFCFA(t.amount)}
                    </td>
                    {role === "ADMIN" && (
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() =>
                            setDeleteTarget({
                              entity: "transaction",
                              id: t.id,
                              label: t.reference,
                            })
                          }
                          className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
                {financialTransactions.length === 0 && (
                  <tr>
                    <td
                      colSpan={5}
                      className="py-8 text-center text-sm text-slate-500"
                    >
                      Aucune transaction enregistrée.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ONGLET 4 : RAPPORTS FINANCIERS JOURNALIERS, MENSUELS ET ANNUELS */}
      {tab === "REPORTS" && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-2">
              {(["DAILY", "MONTHLY", "ANNUAL"] as const).map((sc) => (
                <button
                  key={sc}
                  type="button"
                  onClick={() => setReportScope(sc)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                    reportScope === sc
                      ? "bg-emerald-800 text-white"
                      : "bg-slate-100 text-slate-700"
                  }`}
                >
                  {sc === "DAILY"
                    ? "Journalier"
                    : sc === "MONTHLY"
                    ? "Mensuel"
                    : "Annuel"}
                </button>
              ))}

              {reportScope === "DAILY" && (
                <input
                  type="date"
                  value={selectedDay}
                  onChange={(e) => setSelectedDay(e.target.value)}
                  className="px-3 py-1.5 rounded-xl border border-slate-300 text-xs"
                />
              )}
              {reportScope === "MONTHLY" && (
                <input
                  type="month"
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(e.target.value)}
                  className="px-3 py-1.5 rounded-xl border border-slate-300 text-xs"
                />
              )}
              {reportScope === "ANNUAL" && (
                <select
                  value={selectedYear}
                  onChange={(e) => setSelectedYear(e.target.value)}
                  className="px-3 py-1.5 rounded-xl border border-slate-300 text-xs bg-white"
                >
                  {[...new Set([todayStr.slice(0,4), ...payments.map(p => p.paymentDate.slice(0,4)), ...financialTransactions.map(t => t.transactionDate.slice(0,4))])].sort().reverse().map(year => <option key={year} value={year}>{year}</option>)}
                </select>
              )}
            </div>

            <button
              type="button"
              onClick={() =>
                generateFinancialReportPdf({
                  periodLabel: reportPeriodLabel,
                  payments: reportPayments,
                  transactions: reportTransactions,
                  learners,
                  totalUnpaid: totalUnpaidGlobal,
                  settings,
                })
              }
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-bold shadow cursor-pointer"
            >
              <FileDown className="w-4 h-4" />
              Télécharger Rapport PDF ({reportPeriodLabel})
            </button>
          </div>

          {(() => {
            const pSum = reportPayments.reduce((s, p) => s + p.amount, 0);
            const rSum = reportTransactions
              .filter((t) => t.type === "RECETTE")
              .reduce((s, t) => s + t.amount, 0);
            const dSum = reportTransactions
              .filter((t) => t.type === "DEPENSE")
              .reduce((s, t) => s + t.amount, 0);
            return (
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200">
                  <div className="text-xs text-emerald-800 font-semibold">
                    Scolarité sur la période
                  </div>
                  <div className="text-xl font-extrabold text-emerald-900 mt-1">
                    {formatFCFA(pSum)}
                  </div>
                  <div className="text-[11px] text-emerald-700 mt-0.5">
                    {reportPayments.length} encaissement(s)
                  </div>
                </div>
                <div className="p-4 rounded-xl bg-blue-50 border border-blue-200">
                  <div className="text-xs text-blue-800 font-semibold">
                    Autres Recettes
                  </div>
                  <div className="text-xl font-extrabold text-blue-900 mt-1">
                    {formatFCFA(rSum)}
                  </div>
                </div>
                <div className="p-4 rounded-xl bg-rose-50 border border-rose-200">
                  <div className="text-xs text-rose-800 font-semibold">
                    Dépenses sur la période
                  </div>
                  <div className="text-xl font-extrabold text-rose-900 mt-1">
                    {formatFCFA(dSum)}
                  </div>
                </div>
                <div className="p-4 rounded-xl bg-slate-900 text-white">
                  <div className="text-xs text-amber-300 font-semibold">
                    Résultat Net Période
                  </div>
                  <div className="text-xl font-extrabold mt-1">
                    {formatFCFA(pSum + rSum - dSum)}
                  </div>
                </div>
              </div>
            );
          })()}
        </div>
      )}

      {/* ONGLET 5 : GRILLE TARIFAIRE INITIALE (MODIFIABLE PAR ADMIN) */}
      {tab === "TARIFFS" && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs max-w-3xl">
          <h3 className="text-lg font-bold text-slate-900 mb-1">
            Paramètres Tarifaires Officiels AL-HASHIM
          </h3>
          <p className="text-xs text-slate-500 mb-5">
            Conformément au règlement financier, seuls les administrateurs
            principaux peuvent modifier les tarifs applicables.
          </p>

          <form onSubmit={submitTariffs} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Inscription ou Réinscription (FCFA)
                </label>
                <input
                  type="number"
                  disabled={!canUpdateTariffs}
                  value={tariffForm.registrationFee}
                  onChange={(e) =>
                    setTariffForm({
                      ...tariffForm,
                      registrationFee: Number(e.target.value),
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm disabled:bg-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Formation Annuelle Complète (FCFA)
                </label>
                <input
                  type="number"
                  disabled={!canUpdateTariffs}
                  value={tariffForm.annualTuitionFee}
                  onChange={(e) =>
                    setTariffForm({
                      ...tariffForm,
                      annualTuitionFee: Number(e.target.value),
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm disabled:bg-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Première Tranche (FCFA)
                </label>
                <input
                  type="number"
                  disabled={!canUpdateTariffs}
                  value={tariffForm.tranche1Amount}
                  onChange={(e) =>
                    setTariffForm({
                      ...tariffForm,
                      tranche1Amount: Number(e.target.value),
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm disabled:bg-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Deuxième Tranche (FCFA)
                </label>
                <input
                  type="number"
                  disabled={!canUpdateTariffs}
                  value={tariffForm.tranche2Amount}
                  onChange={(e) =>
                    setTariffForm({
                      ...tariffForm,
                      tranche2Amount: Number(e.target.value),
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm disabled:bg-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Troisième Tranche (FCFA)
                </label>
                <input
                  type="number"
                  disabled={!canUpdateTariffs}
                  value={tariffForm.tranche3Amount}
                  onChange={(e) =>
                    setTariffForm({
                      ...tariffForm,
                      tranche3Amount: Number(e.target.value),
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm disabled:bg-slate-100"
                />
              </div>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700">
              Somme des 3 tranches :{" "}
              <strong>
                {formatFCFA(
                  tariffForm.tranche1Amount +
                    tariffForm.tranche2Amount +
                    tariffForm.tranche3Amount
                )}
              </strong>{" "}
              (Tarif annuel : {formatFCFA(tariffForm.annualTuitionFee)})
            </div>

            {canUpdateTariffs ? (
              <div className="flex items-center justify-between pt-2">
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700">
                  <input
                    type="checkbox"
                    checked={tariffForm.syncFormationsAnnualFee}
                    onChange={(e) =>
                      setTariffForm({
                        ...tariffForm,
                        syncFormationsAnnualFee: e.target.checked,
                      })
                    }
                  />
                  Synchroniser le tarif annuel sur les 6 formations
                </label>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2.5 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-bold cursor-pointer"
                >
                  Enregistrer les nouveaux tarifs
                </button>
              </div>
            ) : (
              <div className="text-xs font-semibold text-amber-800 bg-amber-50 p-3 rounded-xl border border-amber-200">
                Lecture seule : Seul l&apos;Administrateur Principal peut modifier la
                grille tarifaire.
              </div>
            )}
          </form>
        </div>
      )}

      {/* Modal Encaissement Scolarité */}
      {payModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full overflow-hidden">
            <div className="px-6 py-4 bg-emerald-950 text-white flex items-center justify-between">
              <h3 className="font-bold">Enregistrer un Paiement Apprenant</h3>
              <button type="button" onClick={() => setPayModal(false)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={submitPayment} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Apprenant *
                </label>
                {!learners.some(l => !l.isArchived) && <p className="text-sm text-amber-900">Inscrivez un apprenant avant de saisir un paiement.</p>}
                <select
                  required
                  value={payForm.learnerId}
                  onChange={(e) =>
                    setPayForm({
                      ...payForm,
                      learnerId: Number(e.target.value),
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                >
                  {learners
                    .filter((l) => !l.isArchived)
                    .map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.matricule} — {l.lastName.toUpperCase()} {l.firstName}
                      </option>
                    ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Nature du versement *
                  </label>
                  <select
                    value={payForm.paymentType}
                    onChange={(e) => handleSelectPaymentType(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                  >
                    {Object.entries(PAYMENT_TYPE_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Montant versé (FCFA) *
                  </label>
                  <input
                    type="number"
                    min={100}
                    required
                    value={payForm.amount}
                    onChange={(e) =>
                      setPayForm({ ...payForm, amount: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Mode de règlement
                  </label>
                  <select
                    value={payForm.paymentMethod}
                    onChange={(e) =>
                      setPayForm({ ...payForm, paymentMethod: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                  >
                    {Object.entries(PAYMENT_METHOD_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Date
                  </label>
                  <input
                    type="date"
                    required
                    value={payForm.paymentDate}
                    onChange={(e) =>
                      setPayForm({ ...payForm, paymentDate: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Référence Mobile Money / Bordereau (optionnel)
                </label>
                <input
                  value={payForm.reference}
                  onChange={(e) =>
                    setPayForm({ ...payForm, reference: e.target.value })
                  }
                  placeholder="Ex: MTN-MOMO-..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Observation (Paiement partiel ou complet)
                </label>
                <input
                  value={payForm.notes}
                  onChange={(e) =>
                    setPayForm({ ...payForm, notes: e.target.value })
                  }
                  placeholder="Ex: Acompte partiel 1ère tranche..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setPayModal(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 text-xs font-semibold"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-xl bg-emerald-800 text-white text-xs font-bold cursor-pointer"
                >
                  Valider & Émettre le Reçu
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Remise Direction */}
      {discountLearner && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full overflow-hidden">
            <div className="px-6 py-4 bg-amber-700 text-white flex items-center justify-between">
              <h3 className="font-bold">Remise Autorisée par la Direction</h3>
              <button
                type="button"
                onClick={() => setDiscountLearner(null)}
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={submitDiscount} className="p-6 space-y-4">
              <div className="text-xs text-slate-600">
                Apprenant :{" "}
                <strong>
                  {discountLearner.lastName} {discountLearner.firstName} (
                  {discountLearner.matricule})
                </strong>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Montant de la remise accordée (FCFA)
                </label>
                <input
                  type="number"
                  min={0}
                  max={settings.annualTuitionFee}
                  value={discountVal}
                  onChange={(e) => setDiscountVal(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Motif officiel *
                </label>
                <input
                  required
                  value={discountReason}
                  onChange={(e) => setDiscountReason(e.target.value)}
                  placeholder="Ex: Soutien social / fratrie / bourse..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setDiscountLearner(null)}
                  className="px-4 py-2 rounded-xl bg-slate-100 text-xs font-semibold"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-xl bg-amber-700 text-white text-xs font-bold cursor-pointer"
                >
                  Valider la remise
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Recette / Dépense */}
      {txModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full overflow-hidden">
            <div className="px-6 py-4 bg-emerald-950 text-white flex items-center justify-between">
              <h3 className="font-bold">Enregistrer une Recette ou Dépense</h3>
              <button type="button" onClick={() => setTxModal(false)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={submitTransaction} className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Nature
                  </label>
                  <select
                    value={txForm.type}
                    onChange={(e) =>
                      setTxForm({
                        ...txForm,
                        type: e.target.value as "RECETTE" | "DEPENSE",
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                  >
                    <option value="DEPENSE">Dépense</option>
                    <option value="RECETTE">Recette hors scolarité</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Catégorie
                  </label>
                  <select
                    value={txForm.category}
                    onChange={(e) =>
                      setTxForm({ ...txForm, category: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                  >
                    <option value="RESTAURATION">Restauration Internat</option>
                    <option value="SALAIRES">Salaires & Indemnités</option>
                    <option value="EQUIPEMENT">Équipement & Matières</option>
                    <option value="ELECTRICITE_EAU">Électricité & Eau</option>
                    <option value="MAINTENANCE">Maintenance & Réparations</option>
                    <option value="VENTE_ATELIER">Vente Production Atelier</option>
                    <option value="SUBVENTION_DON">Subvention / Don / Waqf</option>
                    <option value="AUTRE">Autre</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Libellé précis *
                </label>
                <input
                  required
                  value={txForm.label}
                  onChange={(e) =>
                    setTxForm({ ...txForm, label: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Montant (FCFA) *
                  </label>
                  <input
                    type="number"
                    min={100}
                    required
                    value={txForm.amount}
                    onChange={(e) =>
                      setTxForm({ ...txForm, amount: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Date
                  </label>
                  <input
                    type="date"
                    required
                    value={txForm.transactionDate}
                    onChange={(e) =>
                      setTxForm({
                        ...txForm,
                        transactionDate: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Bénéficiaire / Fournisseur / Donateur
                </label>
                <input
                  value={txForm.beneficiaryOrPayer}
                  onChange={(e) =>
                    setTxForm({
                      ...txForm,
                      beneficiaryOrPayer: e.target.value,
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setTxModal(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 text-xs font-semibold"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-xl bg-emerald-800 text-white text-xs font-bold cursor-pointer"
                >
                  Enregistrer
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Confirmer l'annulation comptable"
        message={
          deleteTarget
            ? `Confirmez-vous l'annulation définitive de l'écriture ${deleteTarget.label} ? Cette action sera inscrite au journal des opérations sensibles.`
            : ""
        }
        confirmLabel="Annuler l'écriture"
        loading={saving}
        onConfirm={confirmCancelEntry}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
