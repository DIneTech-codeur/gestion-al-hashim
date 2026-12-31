"use client";

import { apiFetch } from "@/lib/transport";

import React, { useState } from "react";
import {
  Home,
  BedDouble,
  ArrowLeftRight,
  Utensils,
  Wrench,
  Plus,
  X,
  CheckCircle2,
} from "lucide-react";
import { BootstrapPayload, formatFCFA } from "@/lib/types";
import { DemoBadge } from "../ui/SharedUi";

interface BoardingProps {
  data: BootstrapPayload;
  onRefresh: () => Promise<void>;
  notify: (msg: string, type?: "success" | "error") => void;
}

export default function BoardingModule({
  data,
  onRefresh,
  notify,
}: BoardingProps) {
  const {
    dormRooms,
    roomAssignments,
    boardingMovements,
    mealLogs,
    boardingIssues,
    learners,
  } = data;

  const [tab, setTab] = useState<
    "ROOMS" | "OCCUPANTS" | "MOVEMENTS" | "MEALS" | "ISSUES"
  >("ROOMS");

  const [roomModal, setRoomModal] = useState(false);
  const [roomForm, setRoomForm] = useState({
    roomNumber: "",
    building: "Pavillon Al-Firdaws (Garçons)",
    gender: "M",
    capacity: 6,
    equipmentNotes: "Lits superposés, moustiquaires, armoires",
  });

  const [assignModal, setAssignModal] = useState(false);
  const [assignForm, setAssignForm] = useState({
    roomId: dormRooms[0]?.id || 0,
    learnerId: learners[0]?.id || 0,
    bedNumber: "Lit 1A",
    startDate: new Date().toISOString().slice(0, 10),
    notes: "",
  });

  const [movModal, setMovModal] = useState(false);
  const [movForm, setMovForm] = useState({
    learnerId: learners[0]?.id || 0,
    movementType: "SORTIE",
    movementDate: new Date().toISOString().slice(0, 10),
    movementTime: new Date().toTimeString().slice(0, 5),
    destinationOrOrigin: "",
    reason: "",
  });

  const [mealModal, setMealModal] = useState(false);
  const [mealForm, setMealForm] = useState({
    mealDate: new Date().toISOString().slice(0, 10),
    mealType: "DEJEUNER",
    menu: "",
    servingsCount: 35,
    costEstimate: 25000,
    observations: "",
  });

  const [issueModal, setIssueModal] = useState(false);
  const [issueForm, setIssueForm] = useState({
    roomId: dormRooms[0]?.id || 0,
    title: "",
    description: "",
    priority: "MOYENNE",
  });

  const [saving, setSaving] = useState(false);

  const learnerMap = new Map(learners.map((l) => [l.id, l]));
  const roomMap = new Map(dormRooms.map((r) => [r.id, r]));

  async function postEntity(payload: Record<string, unknown>, okMsg: string) {
    setSaving(true);
    try {
      const res = await apiFetch("/api/boarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const j = await res.json();
      if (!res.ok) {
        notify(j.error || "Erreur lors de l'enregistrement.", "error");
        setSaving(false);
        return false;
      }
      notify(okMsg);
      await onRefresh();
      return true;
    } catch {
      notify("Erreur réseau.", "error");
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function patchEntity(payload: Record<string, unknown>, okMsg: string) {
    try {
      const res = await apiFetch("/api/boarding", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const j = await res.json();
      if (!res.ok) {
        notify(j.error || "Opération refusée.", "error");
        return;
      }
      notify(okMsg);
      await onRefresh();
    } catch {
      notify("Erreur réseau.", "error");
    }
  }

  const totalCapacity = dormRooms.reduce((s, r) => s + r.capacity, 0);
  const activeOccupants = roomAssignments.filter((a) => a.isActive);

  return (
    <div className="space-y-6">
      {/* En-tête et sous-onglets */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            Hébergement & Restauration ({activeOccupants.length} / {totalCapacity}{" "}
            lits occupés)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Chambres, attributions, entrées/sorties des internes, suivi des repas
            et maintenance des pavillons.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {[
            { id: "ROOMS", label: "Chambres", icon: Home },
            {
              id: "OCCUPANTS",
              label: "Occupants & Historique",
              icon: BedDouble,
            },
            { id: "MOVEMENTS", label: "Entrées / Sorties", icon: ArrowLeftRight },
            { id: "MEALS", label: "Gestion des Repas", icon: Utensils },
            { id: "ISSUES", label: "Signalements", icon: Wrench },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id as typeof tab)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                  tab === t.id
                    ? "bg-emerald-800 text-white"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* 1. CHAMBRES & CAPACITÉS */}
      {tab === "ROOMS" && (
        <div className="space-y-4">
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setAssignForm({
                  ...assignForm,
                  roomId: dormRooms[0]?.id || 0,
                  learnerId: learners[0]?.id || 0,
                });
                setAssignModal(true);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-600 text-white text-xs font-bold cursor-pointer"
            >
              <BedDouble className="w-4 h-4" />
              Attribuer un Lit
            </button>
            <button
              type="button"
              onClick={() => setRoomModal(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-800 text-white text-xs font-bold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Ajouter une Chambre
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {dormRooms.map((r) => {
              const roomOcc = activeOccupants.filter((a) => a.roomId === r.id);
              const pct = Math.min(
                100,
                Math.round((roomOcc.length / Math.max(1, r.capacity)) * 100)
              );
              return (
                <div
                  key={r.id}
                  className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3"
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200">
                        {r.roomNumber}
                      </span>
                      <DemoBadge isDemo={r.isDemo} />
                      <h3 className="text-sm font-bold text-slate-900 mt-1.5">
                        {r.building}
                      </h3>
                    </div>
                    <span className="text-xs font-bold text-slate-600">
                      {r.gender === "F" ? "Filles" : "Garçons"}
                    </span>
                  </div>

                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-slate-600">Occupation</span>
                      <strong>
                        {roomOcc.length} / {r.capacity} lits
                      </strong>
                    </div>
                    <div className="w-full h-2 rounded-full bg-slate-200 overflow-hidden">
                      <div
                        className={`h-full ${
                          pct >= 100 ? "bg-amber-600" : "bg-emerald-700"
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>

                  <p className="text-xs text-slate-500">
                    {r.equipmentNotes || "Équipement standard internat"}
                  </p>

                  <div className="pt-2 border-t border-slate-100 space-y-1">
                    {roomOcc.map((occ) => {
                      const l = learnerMap.get(occ.learnerId);
                      return (
                        <div
                          key={occ.id}
                          className="flex items-center justify-between text-xs text-slate-700"
                        >
                          <span>
                            <strong>{occ.bedNumber} :</strong>{" "}
                            {l ? `${l.lastName} ${l.firstName}` : `#${occ.learnerId}`}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              patchEntity(
                                { entity: "releaseAssignment", id: occ.id },
                                "Lit libéré et archivé dans l'historique."
                              )
                            }
                            className="text-[11px] text-rose-600 font-semibold hover:underline cursor-pointer"
                          >
                            Libérer
                          </button>
                        </div>
                      );
                    })}
                    {roomOcc.length === 0 && (
                      <span className="text-xs text-slate-400">
                        Aucun occupant actif
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 2. LISTE DES OCCUPANTS & HISTORIQUE DES AFFECTATIONS */}
      {tab === "OCCUPANTS" && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">
              Registre des Occupants Actuels & Historique des Affectations
            </h3>
            <button
              type="button"
              onClick={() => setAssignModal(true)}
              className="px-3.5 py-1.5 rounded-xl bg-emerald-800 text-white text-xs font-bold cursor-pointer"
            >
              + Nouvelle Attribution
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase text-slate-600">
                  <th className="py-3 px-4">Chambre & Lit</th>
                  <th className="py-3 px-4">Apprenant Interne</th>
                  <th className="py-3 px-4">Période d&apos;affectation</th>
                  <th className="py-3 px-4">Statut</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {roomAssignments.map((a) => {
                  const r = roomMap.get(a.roomId);
                  const l = learnerMap.get(a.learnerId);
                  return (
                    <tr key={a.id} className="hover:bg-slate-50">
                      <td className="py-3 px-4 text-xs font-bold text-slate-900">
                        {r?.roomNumber || `#${a.roomId}`} — {a.bedNumber}
                        <DemoBadge isDemo={a.isDemo} />
                      </td>
                      <td className="py-3 px-4 text-xs">
                        <div className="font-bold text-slate-800">
                          {l
                            ? `${l.lastName.toUpperCase()} ${l.firstName}`
                            : `#${a.learnerId}`}
                        </div>
                        <div className="text-slate-500">{l?.matricule}</div>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600">
                        Du {a.startDate}{" "}
                        {a.endDate ? `au ${a.endDate}` : "(En cours)"}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                            a.isActive
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {a.isActive ? "Occupant Actif" : "Historique clôturé"}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        {a.isActive && (
                          <button
                            type="button"
                            onClick={() =>
                              patchEntity(
                                { entity: "releaseAssignment", id: a.id },
                                "Affectation clôturée."
                              )
                            }
                            className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 text-xs font-bold cursor-pointer"
                          >
                            Clôturer sortie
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

      {/* 3. SUIVI DES ENTRÉES ET SORTIES */}
      {tab === "MOVEMENTS" && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setMovModal(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-800 text-white text-xs font-bold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Enregistrer une Entrée / Sortie
            </button>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase text-slate-600">
                  <th className="py-3 px-4">Date & Heure</th>
                  <th className="py-3 px-4">Apprenant</th>
                  <th className="py-3 px-4">Mouvement & Destination</th>
                  <th className="py-3 px-4">Retour</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {boardingMovements.map((m) => {
                  const l = learnerMap.get(m.learnerId);
                  return (
                    <tr key={m.id}>
                      <td className="py-3 px-4 text-xs font-semibold">
                        {m.movementDate} à {m.movementTime}
                        <DemoBadge isDemo={m.isDemo} />
                      </td>
                      <td className="py-3 px-4 text-xs font-bold text-slate-900">
                        {l
                          ? `${l.lastName.toUpperCase()} ${l.firstName}`
                          : `#${m.learnerId}`}
                      </td>
                      <td className="py-3 px-4 text-xs">
                        <span className="font-bold text-amber-800 mr-1.5">
                          [{m.movementType}]
                        </span>
                        {m.destinationOrOrigin} — {m.reason}
                      </td>
                      <td className="py-3 px-4 text-xs">
                        {m.returnedAt ? (
                          <span className="text-emerald-700 font-bold">
                            Rentré à {m.returnedAt}
                          </span>
                        ) : m.movementType === "SORTIE" ? (
                          <button
                            type="button"
                            onClick={() =>
                              patchEntity(
                                { entity: "movementReturn", id: m.id },
                                "Retour à l'internat pointé."
                              )
                            }
                            className="px-2.5 py-1 rounded-lg bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                          >
                            Pointer Retour
                          </button>
                        ) : (
                          "—"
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

      {/* 4. GESTION DES REPAS */}
      {tab === "MEALS" && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setMealModal(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-800 text-white text-xs font-bold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Enregistrer un Repas Servi
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {mealLogs.map((meal) => (
              <div
                key={meal.id}
                className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs"
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 text-xs font-bold">
                    {meal.mealType} — {meal.mealDate}
                  </span>
                  <span className="text-xs font-bold text-emerald-800">
                    {meal.servingsCount} rations ({formatFCFA(meal.costEstimate)})
                  </span>
                </div>
                <p className="text-sm font-bold text-slate-900">
                  {meal.menu}
                  <DemoBadge isDemo={meal.isDemo} />
                </p>
                {meal.observations && (
                  <p className="text-xs text-slate-500 mt-1">
                    {meal.observations}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 5. SIGNALEMENT DES PROBLÈMES */}
      {tab === "ISSUES" && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setIssueModal(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-700 text-white text-xs font-bold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Signaler un Problème d&apos;Hébergement
            </button>
          </div>

          <div className="space-y-3">
            {boardingIssues.map((iss) => {
              const r = iss.roomId ? roomMap.get(iss.roomId) : undefined;
              return (
                <div
                  key={iss.id}
                  className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-amber-100 text-amber-900">
                        Priorité {iss.priority}
                      </span>
                      {r && (
                        <span className="text-xs font-mono font-bold text-slate-700">
                          {r.roomNumber}
                        </span>
                      )}
                      <span
                        className={`text-xs font-bold ${
                          iss.status === "RESOLU"
                            ? "text-emerald-700"
                            : "text-rose-700"
                        }`}
                      >
                        [{iss.status}]
                      </span>
                      <DemoBadge isDemo={iss.isDemo} />
                    </div>
                    <h4 className="text-sm font-bold text-slate-900 mt-1">
                      {iss.title}
                    </h4>
                    <p className="text-xs text-slate-600 mt-0.5">
                      {iss.description}
                    </p>
                  </div>
                  {iss.status !== "RESOLU" && (
                    <button
                      type="button"
                      onClick={() =>
                        patchEntity(
                          {
                            entity: "issue",
                            id: iss.id,
                            status: "RESOLU",
                            resolutionNotes: "Réparé et vérifié par l'intendance",
                          },
                          "Problème marqué comme résolu."
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-700 text-white text-xs font-bold shrink-0 cursor-pointer"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      Marquer Résolu
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Modals rapides */}
      {roomModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full overflow-hidden">
            <div className="px-6 py-4 bg-emerald-950 text-white flex justify-between">
              <h3 className="font-bold">Nouvelle Chambre d&apos;Internat</h3>
              <button type="button" onClick={() => setRoomModal(false)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (
                  await postEntity(
                    { entity: "room", ...roomForm },
                    "Chambre créée."
                  )
                )
                  setRoomModal(false);
              }}
              className="p-6 space-y-3"
            >
              <input
                required
                placeholder="Code chambre (ex: CH-GAR-03)"
                value={roomForm.roomNumber}
                onChange={(e) =>
                  setRoomForm({ ...roomForm, roomNumber: e.target.value })
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
              <input
                required
                placeholder="Pavillon / Bâtiment"
                value={roomForm.building}
                onChange={(e) =>
                  setRoomForm({ ...roomForm, building: e.target.value })
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={roomForm.gender}
                  onChange={(e) =>
                    setRoomForm({ ...roomForm, gender: e.target.value })
                  }
                  className="px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                >
                  <option value="M">Pavillon Garçons</option>
                  <option value="F">Pavillon Filles</option>
                </select>
                <input
                  type="number"
                  min={1}
                  value={roomForm.capacity}
                  onChange={(e) =>
                    setRoomForm({
                      ...roomForm,
                      capacity: Number(e.target.value),
                    })
                  }
                  className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <textarea
                rows={2}
                value={roomForm.equipmentNotes}
                onChange={(e) =>
                  setRoomForm({ ...roomForm, equipmentNotes: e.target.value })
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setRoomModal(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 text-xs font-semibold"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-xl bg-emerald-800 text-white text-xs font-bold cursor-pointer"
                >
                  Créer
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {assignModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full overflow-hidden">
            <div className="px-6 py-4 bg-emerald-950 text-white flex justify-between">
              <h3 className="font-bold">Attribuer une Chambre / Lit</h3>
              <button type="button" onClick={() => setAssignModal(false)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (
                  await postEntity(
                    { entity: "assignment", ...assignForm },
                    "Attribution enregistrée."
                  )
                )
                  setAssignModal(false);
              }}
              className="p-6 space-y-3"
            >
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Chambre
                </label>
                <select
                  value={assignForm.roomId}
                  onChange={(e) =>
                    setAssignForm({
                      ...assignForm,
                      roomId: Number(e.target.value),
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                >
                  {dormRooms.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.roomNumber} — {r.building} (
                      {r.gender === "F" ? "Filles" : "Garçons"})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Apprenant
                </label>
                <select
                  value={assignForm.learnerId}
                  onChange={(e) =>
                    setAssignForm({
                      ...assignForm,
                      learnerId: Number(e.target.value),
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                >
                  {learners
                    .filter((l) => !l.isArchived)
                    .map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.lastName.toUpperCase()} {l.firstName} ({l.gender})
                      </option>
                    ))}
                </select>
              </div>
              <input
                required
                placeholder="Numéro de lit (ex: Lit 2B)"
                value={assignForm.bedNumber}
                onChange={(e) =>
                  setAssignForm({ ...assignForm, bedNumber: e.target.value })
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAssignModal(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 text-xs font-semibold"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-xl bg-emerald-800 text-white text-xs font-bold cursor-pointer"
                >
                  Attribuer
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {movModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full overflow-hidden">
            <div className="px-6 py-4 bg-emerald-950 text-white flex justify-between">
              <h3 className="font-bold">Entrée / Sortie d&apos;Interne</h3>
              <button type="button" onClick={() => setMovModal(false)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (
                  await postEntity(
                    { entity: "movement", ...movForm },
                    "Mouvement enregistré."
                  )
                )
                  setMovModal(false);
              }}
              className="p-6 space-y-3"
            >
              <select
                value={movForm.learnerId}
                onChange={(e) =>
                  setMovForm({ ...movForm, learnerId: Number(e.target.value) })
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
              >
                {learners.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.lastName.toUpperCase()} {l.firstName}
                  </option>
                ))}
              </select>
              <select
                value={movForm.movementType}
                onChange={(e) =>
                  setMovForm({ ...movForm, movementType: e.target.value })
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
              >
                <option value="SORTIE">Autorisation de Sortie</option>
                <option value="ENTREE">Retour / Entrée</option>
              </select>
              <input
                required
                placeholder="Destination / Provenance *"
                value={movForm.destinationOrOrigin}
                onChange={(e) =>
                  setMovForm({
                    ...movForm,
                    destinationOrOrigin: e.target.value,
                  })
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
              <input
                required
                placeholder="Motif *"
                value={movForm.reason}
                onChange={(e) =>
                  setMovForm({ ...movForm, reason: e.target.value })
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setMovModal(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 text-xs font-semibold"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-xl bg-emerald-800 text-white text-xs font-bold cursor-pointer"
                >
                  Valider
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {mealModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full overflow-hidden">
            <div className="px-6 py-4 bg-emerald-950 text-white flex justify-between">
              <h3 className="font-bold">Enregistrer un Repas</h3>
              <button type="button" onClick={() => setMealModal(false)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (
                  await postEntity(
                    { entity: "meal", ...mealForm },
                    "Repas enregistré."
                  )
                )
                  setMealModal(false);
              }}
              className="p-6 space-y-3"
            >
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="date"
                  value={mealForm.mealDate}
                  onChange={(e) =>
                    setMealForm({ ...mealForm, mealDate: e.target.value })
                  }
                  className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
                <select
                  value={mealForm.mealType}
                  onChange={(e) =>
                    setMealForm({ ...mealForm, mealType: e.target.value })
                  }
                  className="px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                >
                  <option value="PETIT_DEJEUNER">Petit-déjeuner</option>
                  <option value="DEJEUNER">Déjeuner</option>
                  <option value="DINER">Dîner</option>
                </select>
              </div>
              <input
                required
                placeholder="Menu servi *"
                value={mealForm.menu}
                onChange={(e) =>
                  setMealForm({ ...mealForm, menu: e.target.value })
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="number"
                  min={1}
                  placeholder="Nombre de rations"
                  value={mealForm.servingsCount}
                  onChange={(e) =>
                    setMealForm({
                      ...mealForm,
                      servingsCount: Number(e.target.value),
                    })
                  }
                  className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
                <input
                  type="number"
                  min={0}
                  placeholder="Coût estimé FCFA"
                  value={mealForm.costEstimate}
                  onChange={(e) =>
                    setMealForm({
                      ...mealForm,
                      costEstimate: Number(e.target.value),
                    })
                  }
                  className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setMealModal(false)}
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

      {issueModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full overflow-hidden">
            <div className="px-6 py-4 bg-rose-800 text-white flex justify-between">
              <h3 className="font-bold">Signaler un Problème d&apos;Internat</h3>
              <button type="button" onClick={() => setIssueModal(false)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (
                  await postEntity(
                    { entity: "issue", ...issueForm },
                    "Signalement transmis."
                  )
                )
                  setIssueModal(false);
              }}
              className="p-6 space-y-3"
            >
              <select
                value={issueForm.roomId}
                onChange={(e) =>
                  setIssueForm({ ...issueForm, roomId: Number(e.target.value) })
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
              >
                <option value={0}>Espace commun / Réfectoire</option>
                {dormRooms.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.roomNumber} — {r.building}
                  </option>
                ))}
              </select>
              <input
                required
                placeholder="Titre du problème *"
                value={issueForm.title}
                onChange={(e) =>
                  setIssueForm({ ...issueForm, title: e.target.value })
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
              <textarea
                required
                rows={3}
                placeholder="Description précise *"
                value={issueForm.description}
                onChange={(e) =>
                  setIssueForm({ ...issueForm, description: e.target.value })
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
              <select
                value={issueForm.priority}
                onChange={(e) =>
                  setIssueForm({ ...issueForm, priority: e.target.value })
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
              >
                <option value="BASSE">Priorité Basse</option>
                <option value="MOYENNE">Priorité Moyenne</option>
                <option value="HAUTE">Priorité Haute</option>
                <option value="URGENTE">Urgence Immédiate</option>
              </select>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIssueModal(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 text-xs font-semibold"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-xl bg-rose-700 text-white text-xs font-bold cursor-pointer"
                >
                  Signaler
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
