"use client";

import { apiFetch } from "@/lib/transport";

import React, { useState, useMemo, useRef } from "react";
import QrScanner from "./QrScanner";
import {
  CheckCircle2,
  Clock,
  AlertTriangle,
  Save,
  BarChart2,
  History,
  Download,
} from "lucide-react";
import { BootstrapPayload } from "@/lib/types";
import { DemoBadge, exportRowsToCsv } from "../ui/SharedUi";

interface AttendanceProps {
  data: BootstrapPayload;
  onRefresh: () => Promise<void>;
  notify: (msg: string, type?: "success" | "error") => void;
}

export default function AttendanceModule({
  data,
  onRefresh,
  notify,
}: AttendanceProps) {
  const { formations, classGroups, learners, learnerAttendance } = data;

  const [tab, setTab] = useState<"DAILY_CALL" | "HISTORY" | "REPORTS">(
    "DAILY_CALL"
  );
  const [selectedDate, setSelectedDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [selectedFormationId, setSelectedFormationId] = useState<string>("ALL");
  const [selectedClassId, setSelectedClassId] = useState<string>("ALL");
  const [saving, setSaving] = useState(false);
  const [scanning, setScanning] = useState(false);
  const scanned = useRef(new Set<string>());

  // Le scan marque la présence du jour et n'écrase jamais un appel déjà fait.
  async function markByCode(code: string) {
    const l = learners.find((x) => x.matricule === code);
    if (!l) return "Carte inconnue ou élève hors de vos classes.";
    const name = `${l.firstName} ${l.lastName}`;
    const date = new Date().toLocaleDateString("en-CA");
    const key = `${date}:${l.id}`;
    if (scanned.current.has(key) || learnerAttendance.some((a) => a.learnerId === l.id && a.date === date)) return `${name} : déjà pointé aujourd'hui.`;
    const res = await apiFetch("/api/attendance", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ date, learnerId: l.id, formationId: l.formationId, classGroupId: l.classGroupId, status: "PRESENT" }) });
    if (!res.ok) return `${name} : pointage refusé.`;
    scanned.current.add(key);
    return `${name} : présent ✅`;
  }

  // État local de la feuille d'appel
  const [drafts, setDrafts] = useState<
    Record<
      number,
      {
        status: string;
        minutesLate: number;
        isJustified: boolean;
        justification: string;
      }
    >
  >({});

  const activeLearners = useMemo(() => {
    return learners.filter((l) => {
      if (l.isArchived || l.status !== "ACTIF") return false;
      if (
        selectedFormationId !== "ALL" &&
        l.formationId !== Number(selectedFormationId)
      )
        return false;
      if (
        selectedClassId !== "ALL" &&
        l.classGroupId !== Number(selectedClassId)
      )
        return false;
      return true;
    });
  }, [learners, selectedFormationId, selectedClassId]);

  const existingByLearnerForDate = useMemo(() => {
    const map = new Map<
      number,
      (typeof learnerAttendance)[number]
    >();
    for (const r of learnerAttendance) {
      if (r.date === selectedDate) {
        map.set(r.learnerId, r);
      }
    }
    return map;
  }, [learnerAttendance, selectedDate]);

  function getRowState(learnerId: number) {
    if (drafts[learnerId]) return drafts[learnerId];
    const ex = existingByLearnerForDate.get(learnerId);
    if (ex) {
      return {
        status: ex.status,
        minutesLate: ex.minutesLate,
        isJustified: ex.isJustified,
        justification: ex.justification || "",
      };
    }
    return {
      status: "PRESENT",
      minutesLate: 0,
      isJustified: false,
      justification: "",
    };
  }

  function updateDraft(
    learnerId: number,
    patch: Partial<{
      status: string;
      minutesLate: number;
      isJustified: boolean;
      justification: string;
    }>
  ) {
    const current = getRowState(learnerId);
    setDrafts((prev) => ({
      ...prev,
      [learnerId]: { ...current, ...patch },
    }));
  }

  async function saveCallSheet() {
    if (activeLearners.length === 0) return;
    setSaving(true);
    try {
      const records = activeLearners.map((l) => {
        const st = getRowState(l.id);
        return {
          learnerId: l.id,
          formationId: l.formationId,
          classGroupId: l.classGroupId,
          status: st.status,
          minutesLate: st.status === "RETARD" ? st.minutesLate || 10 : 0,
          isJustified: st.isJustified,
          justification: st.justification,
        };
      });

      const res = await apiFetch("/api/attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date: selectedDate, records }),
      });
      const j = await res.json();
      if (!res.ok) {
        notify(j.error || "Erreur enregistrement appel.", "error");
        setSaving(false);
        return;
      }
      setDrafts({});
      notify(
        `Appel du ${selectedDate} enregistré pour ${records.length} apprenant(s).`
      );
      await onRefresh();
    } catch {
      notify("Erreur réseau.", "error");
    } finally {
      setSaving(false);
    }
  }

  async function quickJustify(id: number) {
    const motif = window.prompt(
      "Saisissez le motif officiel de justification (parent / certificat médical) :"
    );
    if (motif === null) return;
    try {
      const res = await apiFetch("/api/attendance", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id,
          isJustified: true,
          justification: motif || "Justifié par le tuteur",
        }),
      });
      if (res.ok) {
        notify("Absence / retard marqué comme justifié.");
        await onRefresh();
      }
    } catch {
      notify("Erreur réseau.", "error");
    }
  }

  const learnerMap = useMemo(
    () => new Map(learners.map((l) => [l.id, l])),
    [learners]
  );
  const formationMap = useMemo(
    () => new Map(formations.map((f) => [f.id, f])),
    [formations]
  );

  return (
    <div className="space-y-6">
      {scanning && <QrScanner onCode={markByCode} onClose={() => { setScanning(false); void onRefresh(); }} />}
      <button type="button" onClick={() => setScanning(true)} className="px-4 py-2.5 rounded-xl bg-emerald-800 text-white text-xs font-bold cursor-pointer">Scanner les cartes</button>
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            Gestion Quotidienne des Présences
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Feuille d&apos;appel quotidienne, retards, justification des absences,
            historique individuel et rapports par classe/formation.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setTab("DAILY_CALL")}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer ${
              tab === "DAILY_CALL"
                ? "bg-emerald-800 text-white"
                : "bg-slate-100 text-slate-700"
            }`}
          >
            <CheckCircle2 className="w-4 h-4" />
            Feuille d&apos;Appel Quotidienne
          </button>
          <button
            type="button"
            onClick={() => setTab("HISTORY")}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer ${
              tab === "HISTORY"
                ? "bg-emerald-800 text-white"
                : "bg-slate-100 text-slate-700"
            }`}
          >
            <History className="w-4 h-4" />
            Absences, Retards & Historique
          </button>
          <button
            type="button"
            onClick={() => setTab("REPORTS")}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer ${
              tab === "REPORTS"
                ? "bg-emerald-800 text-white"
                : "bg-slate-100 text-slate-700"
            }`}
          >
            <BarChart2 className="w-4 h-4" />
            Rapports par Formation & Classe
          </button>
        </div>
      </div>

      {tab === "DAILY_CALL" && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="p-4 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-500 mb-0.5">
                  Date d&apos;appel
                </label>
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => {
                    setSelectedDate(e.target.value);
                    setDrafts({});
                  }}
                  className="px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-semibold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-500 mb-0.5">
                  Formation
                </label>
                <select
                  value={selectedFormationId}
                  onChange={(e) => {
                    setSelectedFormationId(e.target.value);
                    setSelectedClassId("ALL");
                  }}
                  className="px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-xs"
                >
                  <option value="ALL">Toutes les formations</option>
                  {formations.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-500 mb-0.5">
                  Classe / Groupe
                </label>
                <select
                  value={selectedClassId}
                  onChange={(e) => setSelectedClassId(e.target.value)}
                  className="px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-xs"
                >
                  <option value="ALL">Toutes les classes</option>
                  {classGroups
                    .filter(
                      (c) =>
                        selectedFormationId === "ALL" ||
                        c.formationId === Number(selectedFormationId)
                    )
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                </select>
              </div>
            </div>

            <button
              type="button"
              disabled={saving || activeLearners.length === 0}
              onClick={saveCallSheet}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-bold shadow disabled:opacity-50 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              {saving
                ? "Sauvegarde..."
                : `Enregistrer l'appel (${activeLearners.length})`}
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] font-bold uppercase text-slate-600 bg-white">
                  <th className="py-3 px-4">Apprenant</th>
                  <th className="py-3 px-4">Statut du Jour</th>
                  <th className="py-3 px-4">Retard (min)</th>
                  <th className="py-3 px-4">Justifié ?</th>
                  <th className="py-3 px-4">Motif / Observation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {activeLearners.map((l) => {
                  const st = getRowState(l.id);
                  return (
                    <tr key={l.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4">
                        <div className="font-bold text-xs text-slate-900">
                          {l.lastName.toUpperCase()} {l.firstName}
                          <DemoBadge isDemo={l.isDemo} />
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {l.matricule} • {formationMap.get(l.formationId)?.name}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="inline-flex rounded-xl border border-slate-200 overflow-hidden">
                          {(["PRESENT", "RETARD", "ABSENT"] as const).map(
                            (val) => (
                              <button
                                key={val}
                                type="button"
                                onClick={() =>
                                  updateDraft(l.id, { status: val })
                                }
                                className={`px-2.5 py-1 text-xs font-bold cursor-pointer ${
                                  st.status === val
                                    ? val === "PRESENT"
                                      ? "bg-emerald-700 text-white"
                                      : val === "RETARD"
                                      ? "bg-amber-500 text-slate-950"
                                      : "bg-rose-600 text-white"
                                    : "bg-white text-slate-600 hover:bg-slate-100"
                                }`}
                              >
                                {val === "PRESENT"
                                  ? "Présent"
                                  : val === "RETARD"
                                  ? "Retard"
                                  : "Absent"}
                              </button>
                            )
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        {st.status === "RETARD" ? (
                          <input
                            type="number"
                            min={1}
                            value={st.minutesLate || 10}
                            onChange={(e) =>
                              updateDraft(l.id, {
                                minutesLate: Number(e.target.value),
                              })
                            }
                            className="w-20 px-2 py-1 rounded-lg border border-slate-300 text-xs"
                          />
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        {st.status !== "PRESENT" ? (
                          <input
                            type="checkbox"
                            checked={st.isJustified}
                            onChange={(e) =>
                              updateDraft(l.id, {
                                isJustified: e.target.checked,
                              })
                            }
                            className="rounded text-emerald-700"
                          />
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <input
                          value={st.justification}
                          onChange={(e) =>
                            updateDraft(l.id, { justification: e.target.value })
                          }
                          placeholder="Motif éventuel..."
                          className="w-full px-2.5 py-1 rounded-lg border border-slate-200 text-xs"
                        />
                      </td>
                    </tr>
                  );
                })}
                {activeLearners.length === 0 && (
                  <tr>
                    <td
                      colSpan={5}
                      className="py-8 text-center text-sm text-slate-500"
                    >
                      Aucun apprenant actif dans ce filtre.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "HISTORY" && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">
              Journal Individuel des Présences, Absences et Justifications
            </h3>
            <button
              type="button"
              onClick={() =>
                exportRowsToCsv(
                  `Presences_AL_HASHIM.csv`,
                  [
                    "Date",
                    "Matricule",
                    "Apprenant",
                    "Statut",
                    "Minutes Retard",
                    "Justifié",
                    "Motif",
                  ],
                  learnerAttendance.map((r) => {
                    const l = learnerMap.get(r.learnerId);
                    return [
                      r.date,
                      l?.matricule || "",
                      l ? `${l.lastName} ${l.firstName}` : "",
                      r.status,
                      r.minutesLate,
                      r.isJustified ? "Oui" : "Non",
                      r.justification || "",
                    ];
                  })
                )
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase text-slate-600">
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Apprenant</th>
                  <th className="py-3 px-4">Statut</th>
                  <th className="py-3 px-4">Justification</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {learnerAttendance.map((r) => {
                  const l = learnerMap.get(r.learnerId);
                  return (
                    <tr key={r.id} className="hover:bg-slate-50">
                      <td className="py-3 px-4 text-xs font-semibold text-slate-700">
                        {r.date}
                        <DemoBadge isDemo={r.isDemo} />
                      </td>
                      <td className="py-3 px-4 text-xs">
                        <div className="font-bold text-slate-900">
                          {l
                            ? `${l.lastName.toUpperCase()} ${l.firstName}`
                            : `#${r.learnerId}`}
                        </div>
                        <div className="text-slate-500">{l?.matricule}</div>
                      </td>
                      <td className="py-3 px-4">
                        {r.status === "PRESENT" && (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold">
                            Présent
                          </span>
                        )}
                        {r.status === "RETARD" && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-xs font-bold">
                            <Clock className="w-3 h-3" />
                            Retard ({r.minutesLate} min)
                          </span>
                        )}
                        {r.status === "ABSENT" && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 text-xs font-bold">
                            <AlertTriangle className="w-3 h-3" />
                            Absent
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600">
                        {r.status === "PRESENT" ? (
                          "—"
                        ) : r.isJustified ? (
                          <span className="text-emerald-700 font-semibold">
                            Justifié : {r.justification || "Oui"}
                          </span>
                        ) : (
                          <span className="text-rose-700 font-semibold">
                            Non justifié {r.justification ? `(${r.justification})` : ""}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right">
                        {r.status !== "PRESENT" && !r.isJustified && (
                          <button
                            type="button"
                            onClick={() => quickJustify(r.id)}
                            className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-bold cursor-pointer"
                          >
                            Justifier
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "REPORTS" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {formations.map((f) => {
            const recs = learnerAttendance.filter((r) => r.formationId === f.id);
            const pres = recs.filter((r) => r.status === "PRESENT").length;
            const ret = recs.filter((r) => r.status === "RETARD").length;
            const abs = recs.filter((r) => r.status === "ABSENT").length;
            const rate =
              recs.length > 0
                ? Math.round(((pres + ret) / recs.length) * 100)
                : 0;
            return (
              <div
                key={f.id}
                className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs"
              >
                <div className="flex items-center justify-between mb-2">
                  <h4 className="text-sm font-bold text-slate-900">{f.name}</h4>
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-xs font-extrabold">
                    Assiduité : {recs.length ? `${rate}%` : "—"}
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-slate-200 overflow-hidden mb-3">
                  <div
                    className="h-full bg-emerald-700"
                    style={{ width: `${rate}%` }}
                  />
                </div>
                <div className="grid grid-cols-3 gap-2 text-center text-xs">
                  <div className="p-2 rounded-xl bg-emerald-50 text-emerald-800">
                    <strong>{pres}</strong> Présents
                  </div>
                  <div className="p-2 rounded-xl bg-amber-50 text-amber-800">
                    <strong>{ret}</strong> Retards
                  </div>
                  <div className="p-2 rounded-xl bg-rose-50 text-rose-800">
                    <strong>{abs}</strong> Absents
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
