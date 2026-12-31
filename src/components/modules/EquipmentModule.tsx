"use client";

import { apiFetch } from "@/lib/transport";

import React, { useState } from "react";
import {
  Wrench,
  Plus,
  AlertTriangle,
  CheckCircle2,
  Edit3,
  Trash2,
  X,
} from "lucide-react";
import { BootstrapPayload, EquipmentItem, formatFCFA } from "@/lib/types";
import { ACTION_PERMISSIONS } from "@/lib/permissions";
import { ConfirmDialog, DemoBadge } from "../ui/SharedUi";

interface EquipmentProps {
  data: BootstrapPayload;
  onRefresh: () => Promise<void>;
  notify: (msg: string, type?: "success" | "error") => void;
}

export default function EquipmentModule({
  data,
  onRefresh,
  notify,
}: EquipmentProps) {
  const {
    user,
    equipments,
    equipmentIncidents,
    allFormationsCatalog,
  } = data;

  const role = user.role;
  const canManage = ACTION_PERMISSIONS.manageEquipmentInventory(role);
  const canReport = ACTION_PERMISSIONS.reportEquipmentIncident(role);

  const [tab, setTab] = useState<"INVENTORY" | "INCIDENTS">("INVENTORY");
  const [catFilter, setCatFilter] = useState("ALL");

  const [eqModal, setEqModal] = useState(false);
  const [eqForm, setEqForm] = useState({
    id: 0,
    name: "",
    category: "INFORMATIQUE",
    formationId: 0,
    totalQuantity: 1,
    damagedQuantity: 0,
    condition: "BON_ETAT",
    location: "",
    unitValue: 0,
    notes: "",
  });

  const [incModal, setIncModal] = useState(false);
  const [incForm, setIncForm] = useState({
    equipmentId: equipments[0]?.id || 0,
    incidentType: "PANNE",
    quantityAffected: 1,
    description: "",
    repairCost: 0,
  });

  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<EquipmentItem | null>(null);

  const formationMap = new Map(
    allFormationsCatalog.map((f) => [f.id, f.name])
  );
  const eqMap = new Map(equipments.map((e) => [e.id, e]));

  const filteredEq = equipments.filter(
    (e) => catFilter === "ALL" || e.category === catFilter
  );

  function openNewEq() {
    setEqForm({
      id: 0,
      name: "",
      category: "INFORMATIQUE",
      formationId: 0,
      totalQuantity: 1,
      damagedQuantity: 0,
      condition: "BON_ETAT",
      location: "",
      unitValue: 0,
      notes: "",
    });
    setEqModal(true);
  }

  function openEditEq(item: EquipmentItem) {
    setEqForm({
      id: item.id,
      name: item.name,
      category: item.category,
      formationId: item.formationId || 0,
      totalQuantity: item.totalQuantity,
      damagedQuantity: item.damagedQuantity,
      condition: item.condition,
      location: item.location,
      unitValue: item.unitValue,
      notes: item.notes || "",
    });
    setEqModal(true);
  }

  async function saveEquipment(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const isEdit = eqForm.id > 0;
      const res = await apiFetch("/api/equipments", {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entity: "equipment",
          ...eqForm,
          formationId: eqForm.formationId || null,
        }),
      });
      const j = await res.json();
      if (!res.ok) {
        notify(j.error || "Erreur inventaire.", "error");
        setSaving(false);
        return;
      }
      notify(isEdit ? "Équipement mis à jour." : "Équipement ajouté à l'inventaire.");
      setEqModal(false);
      await onRefresh();
    } catch {
      notify("Erreur réseau.", "error");
    } finally {
      setSaving(false);
    }
  }

  async function saveIncident(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await apiFetch("/api/equipments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ entity: "incident", ...incForm }),
      });
      const j = await res.json();
      if (!res.ok) {
        notify(j.error || "Erreur signalement.", "error");
        setSaving(false);
        return;
      }
      notify("Incident matériel enregistré et stock disponible mis à jour.");
      setIncModal(false);
      await onRefresh();
    } catch {
      notify("Erreur réseau.", "error");
    } finally {
      setSaving(false);
    }
  }

  async function markRepaired(id: number) {
    try {
      const res = await apiFetch("/api/equipments", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ entity: "incident", id, status: "REPARE" }),
      });
      if (res.ok) {
        notify("Matériel marqué réparé et remis en stock disponible !");
        await onRefresh();
      }
    } catch {
      notify("Erreur réseau.", "error");
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      const res = await apiFetch(`/api/equipments?id=${deleteTarget.id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        notify("Équipement retiré de l'inventaire.");
        setDeleteTarget(null);
        await onRefresh();
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            Gestion des Équipements & Inventaire
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Matériel informatique, machines et outils professionnels,
            équipements pédagogiques, affectations et réparations.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setTab("INVENTORY")}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer ${
              tab === "INVENTORY"
                ? "bg-emerald-800 text-white"
                : "bg-slate-100 text-slate-700"
            }`}
          >
            Inventaire ({equipments.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("INCIDENTS")}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer ${
              tab === "INCIDENTS"
                ? "bg-emerald-800 text-white"
                : "bg-slate-100 text-slate-700"
            }`}
          >
            Dégradations & Réparations ({equipmentIncidents.length})
          </button>
          {canReport && (
            <button
              type="button"
              onClick={() => {
                setIncForm({
                  ...incForm,
                  equipmentId: equipments[0]?.id || 0,
                });
                setIncModal(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-600 text-white text-xs font-bold cursor-pointer"
            >
              <AlertTriangle className="w-4 h-4" />
              Signaler Dégradation / Panne
            </button>
          )}
          {canManage && (
            <button
              type="button"
              onClick={openNewEq}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-800 text-white text-xs font-bold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Ajouter Matériel
            </button>
          )}
        </div>
      </div>

      {tab === "INVENTORY" && (
        <>
          <div className="flex flex-wrap gap-2">
            {[
              { id: "ALL", label: "Toutes catégories" },
              { id: "INFORMATIQUE", label: "Matériel Informatique" },
              { id: "MACHINES_OUTILS", label: "Machines & Outils Pro" },
              { id: "SOLAIRE_ELECTRIQUE", label: "Solaire & Électrique" },
              { id: "PEDAGOGIQUE", label: "Équipements Pédagogiques" },
            ].map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setCatFilter(c.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                  catFilter === c.id
                    ? "bg-slate-900 text-white"
                    : "bg-white border border-slate-200 text-slate-700"
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase text-slate-600">
                    <th className="py-3 px-4">Code & Désignation</th>
                    <th className="py-3 px-4">Catégorie & Formation</th>
                    <th className="py-3 px-4">Quantités</th>
                    <th className="py-3 px-4">Emplacement & État</th>
                    {canManage && (
                      <th className="py-3 px-4 text-right">Actions</th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {filteredEq.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50">
                      <td className="py-3 px-4">
                        <div className="font-mono text-xs font-bold text-emerald-800">
                          {item.inventoryCode}
                          <DemoBadge isDemo={item.isDemo} />
                        </div>
                        <div className="font-bold text-xs text-slate-900">
                          {item.name}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs">
                        <div className="font-semibold text-slate-700">
                          {item.category}
                        </div>
                        <div className="text-slate-500">
                          {item.formationId
                            ? formationMap.get(item.formationId)
                            : "Usage transversal centre"}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs">
                        <span className="font-extrabold text-emerald-700">
                          {item.availableQuantity} dispo
                        </span>{" "}
                        / {item.totalQuantity} total
                        {item.damagedQuantity > 0 && (
                          <div className="text-[11px] text-rose-600 font-bold">
                            {item.damagedQuantity} en panne/maintenance
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-xs">
                        <div className="font-semibold text-slate-800">
                          {item.location}
                        </div>
                        <div className="text-slate-500">
                          État : {item.condition} • Val. unit:{" "}
                          {formatFCFA(item.unitValue)}
                        </div>
                      </td>
                      {canManage && (
                        <td className="py-3 px-4 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditEq(item)}
                              className="p-1.5 rounded-lg text-blue-700 hover:bg-blue-50 cursor-pointer"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            {role === "ADMIN" && (
                              <button
                                type="button"
                                onClick={() => setDeleteTarget(item)}
                                className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {tab === "INCIDENTS" && (
        <div className="space-y-3">
          {equipmentIncidents.map((inc) => {
            const eqItem = eqMap.get(inc.equipmentId);
            return (
              <div
                key={inc.id}
                className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div>
                  <div className="flex items-center gap-2 text-xs">
                    <span className="px-2 py-0.5 rounded font-bold bg-amber-100 text-amber-900">
                      {inc.incidentType}
                    </span>
                    <span className="font-semibold text-slate-500">
                      {inc.incidentDate}
                    </span>
                    <span className="font-bold text-emerald-800">
                      [{inc.status}]
                    </span>
                    <DemoBadge isDemo={inc.isDemo} />
                  </div>
                  <h4 className="text-sm font-bold text-slate-900 mt-1">
                    {eqItem?.name || `#${inc.equipmentId}`} (Qté affectée :{" "}
                    {inc.quantityAffected})
                  </h4>
                  <p className="text-xs text-slate-600 mt-0.5">
                    {inc.description} — Coût réparation :{" "}
                    <strong>{formatFCFA(inc.repairCost)}</strong>
                  </p>
                </div>

                {canManage && inc.status !== "REPARE" && (
                  <button
                    type="button"
                    onClick={() => markRepaired(inc.id)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-700 text-white text-xs font-bold shrink-0 cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    Valider Réparation
                  </button>
                )}
              </div>
            );
          })}
          {equipmentIncidents.length === 0 && (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
              Aucune dégradation ou panne signalée.
            </div>
          )}
        </div>
      )}

      {/* Modal Matériel */}
      {eqModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full overflow-hidden">
            <div className="px-6 py-4 bg-emerald-950 text-white flex justify-between">
              <h3 className="font-bold">
                {eqForm.id > 0
                  ? "Modifier l'Équipement"
                  : "Nouvel Équipement d'Inventaire"}
              </h3>
              <button type="button" onClick={() => setEqModal(false)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={saveEquipment} className="p-6 space-y-3.5">
              <input
                required
                placeholder="Désignation complète du matériel *"
                value={eqForm.name}
                onChange={(e) => setEqForm({ ...eqForm, name: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={eqForm.category}
                  onChange={(e) =>
                    setEqForm({ ...eqForm, category: e.target.value })
                  }
                  className="px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                >
                  <option value="INFORMATIQUE">Matériel Informatique</option>
                  <option value="MACHINES_OUTILS">Machines & Outils Pro</option>
                  <option value="SOLAIRE_ELECTRIQUE">Solaire & Élec</option>
                  <option value="PEDAGOGIQUE">Pédagogique</option>
                  <option value="MOBILIER">Mobilier</option>
                </select>
                <select
                  value={eqForm.formationId}
                  onChange={(e) =>
                    setEqForm({
                      ...eqForm,
                      formationId: Number(e.target.value),
                    })
                  }
                  className="px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                >
                  <option value={0}>Affectation transversale</option>
                  {allFormationsCatalog.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600">
                    Qté Totale
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={eqForm.totalQuantity}
                    onChange={(e) =>
                      setEqForm({
                        ...eqForm,
                        totalQuantity: Number(e.target.value),
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600">
                    En panne
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={eqForm.damagedQuantity}
                    onChange={(e) =>
                      setEqForm({
                        ...eqForm,
                        damagedQuantity: Number(e.target.value),
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600">
                    Valeur unit.
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={eqForm.unitValue}
                    onChange={(e) =>
                      setEqForm({
                        ...eqForm,
                        unitValue: Number(e.target.value),
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              </div>
              <input
                required
                placeholder="Salle / Atelier d'affectation *"
                value={eqForm.location}
                onChange={(e) =>
                  setEqForm({ ...eqForm, location: e.target.value })
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEqModal(false)}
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

      {/* Modal Incident */}
      {incModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full overflow-hidden">
            <div className="px-6 py-4 bg-amber-700 text-white flex justify-between">
              <h3 className="font-bold flex items-center gap-2">
                <Wrench className="w-4 h-4" />
                Signaler une Dégradation / Réparation
              </h3>
              <button type="button" onClick={() => setIncModal(false)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={saveIncident} className="p-6 space-y-3.5">
              <select
                value={incForm.equipmentId}
                onChange={(e) =>
                  setIncForm({
                    ...incForm,
                    equipmentId: Number(e.target.value),
                  })
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
              >
                {equipments.map((eq) => (
                  <option key={eq.id} value={eq.id}>
                    {eq.inventoryCode} — {eq.name}
                  </option>
                ))}
              </select>
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={incForm.incidentType}
                  onChange={(e) =>
                    setIncForm({ ...incForm, incidentType: e.target.value })
                  }
                  className="px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                >
                  <option value="PANNE">Panne technique</option>
                  <option value="DEGRADATION">Dégradation</option>
                  <option value="MAINTENANCE">Maintenance préventive</option>
                </select>
                <input
                  type="number"
                  min={1}
                  placeholder="Qté affectée"
                  value={incForm.quantityAffected}
                  onChange={(e) =>
                    setIncForm({
                      ...incForm,
                      quantityAffected: Number(e.target.value),
                    })
                  }
                  className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <textarea
                required
                rows={3}
                placeholder="Description du constat *"
                value={incForm.description}
                onChange={(e) =>
                  setIncForm({ ...incForm, description: e.target.value })
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
              <input
                type="number"
                min={0}
                placeholder="Coût estimé de réparation (FCFA)"
                value={incForm.repairCost}
                onChange={(e) =>
                  setIncForm({
                    ...incForm,
                    repairCost: Number(e.target.value),
                  })
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIncModal(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 text-xs font-semibold"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-xl bg-amber-700 text-white text-xs font-bold cursor-pointer"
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
        title="Retirer cet équipement de l'inventaire"
        message={
          deleteTarget
            ? `Confirmez-vous la suppression de « ${deleteTarget.name} » ?`
            : ""
        }
        loading={saving}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
