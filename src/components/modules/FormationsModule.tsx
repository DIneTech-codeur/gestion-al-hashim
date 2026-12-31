"use client";

import { apiFetch } from "@/lib/transport";

import React, { useState } from "react";
import {
  BookOpen,
  Plus,
  Edit3,
  Users,
  Award,
  Layers,
  Trash2,
  X,
} from "lucide-react";
import {
  BootstrapPayload,
  ClassGroup,
  Formation,
  formatFCFA,
} from "@/lib/types";
import { ACTION_PERMISSIONS } from "@/lib/permissions";
import { ConfirmDialog, DemoBadge } from "../ui/SharedUi";

interface FormationsProps {
  data: BootstrapPayload;
  onRefresh: () => Promise<void>;
  notify: (msg: string, type?: "success" | "error") => void;
}

export default function FormationsModule({
  data,
  onRefresh,
  notify,
}: FormationsProps) {
  const { user, formations, classGroups, learners, staff, evaluations } = data;
  const role = user.role;

  const canManageFormations =
    ACTION_PERMISSIONS.manageFormationsAndClasses(role);
  const canUpdateProgress = ACTION_PERMISSIONS.updateCourseProgress(role);
  const canManageEvals = ACTION_PERMISSIONS.manageEvaluations(role);

  const [tab, setTab] = useState<"FORMATIONS" | "CLASSES" | "EVALUATIONS">(
    "FORMATIONS"
  );

  // Formulaire Formation
  const [fModal, setFModal] = useState(false);
  const [fForm, setFForm] = useState({
    id: 0,
    code: "",
    name: "",
    description: "",
    quranProgram:
      "Lecture coranique, Tajwid pratique et mémorisation (Hifz)",
    durationMonths: 12,
    annualFee: 350000,
    leadTeacherId: 0,
    capacity: 25,
    syllabus: "",
    progressPercent: 0,
    isActive: true,
  });

  // Formulaire Classe
  const [cModal, setCModal] = useState(false);
  const [cForm, setCForm] = useState({
    id: 0,
    name: "",
    formationId: formations[0]?.id || 0,
    teacherId: 0,
    quranTeacherId: 0,
    room: "",
    schedule: "Lun-Ven : 07h30-09h30 Quran | 10h00-16h30 Atelier",
    maxStudents: 25,
    progressPercent: 0,
    progressNote: "",
  });

  // Formulaire Évaluation
  const [eModal, setEModal] = useState(false);
  const [eForm, setEForm] = useState({
    learnerId: learners[0]?.id || 0,
    formationId: learners[0]?.formationId || formations[0]?.id || 0,
    classGroupId: learners[0]?.classGroupId || 0,
    title: "",
    category: "METIER",
    score: 15,
    maxScore: 20,
    appreciation: "",
    evaluationDate: new Date().toISOString().slice(0, 10),
  });

  const [saving, setSaving] = useState(false);
  const [deleteInfo, setDeleteInfo] = useState<{
    entity: "formation" | "classGroup" | "evaluation";
    id: number;
    label: string;
  } | null>(null);

  const staffMap = new Map(
    staff.map((s) => [s.id, `${s.firstName} ${s.lastName}`])
  );
  const formationMap = new Map(formations.map((f) => [f.id, f]));
  const learnerMap = new Map(learners.map((l) => [l.id, l]));

  function openNewFormation() {
    setFForm({
      id: 0,
      code: "",
      name: "",
      description: "",
      quranProgram:
        "Lecture coranique, Tajwid pratique et mémorisation (Hifz)",
      durationMonths: 12,
      annualFee: data.settings.annualTuitionFee || 350000,
      leadTeacherId: 0,
      capacity: 25,
      syllabus: "",
      progressPercent: 0,
      isActive: true,
    });
    setFModal(true);
  }

  function openEditFormation(f: Formation) {
    setFForm({
      id: f.id,
      code: f.code,
      name: f.name,
      description: f.description,
      quranProgram: f.quranProgram,
      durationMonths: f.durationMonths,
      annualFee: f.annualFee,
      leadTeacherId: f.leadTeacherId || 0,
      capacity: f.capacity,
      syllabus: f.syllabus,
      progressPercent: f.progressPercent,
      isActive: f.isActive,
    });
    setFModal(true);
  }

  async function saveFormation(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const isEdit = fForm.id > 0;
      const res = await apiFetch("/api/formations", {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entity: "formation",
          ...fForm,
          leadTeacherId: fForm.leadTeacherId || null,
        }),
      });
      const j = await res.json();
      if (!res.ok) {
        notify(j.error || "Erreur sauvegarde formation.", "error");
        setSaving(false);
        return;
      }
      notify(isEdit ? "Formation mise à jour." : "Nouvelle formation créée.");
      setFModal(false);
      await onRefresh();
    } catch {
      notify("Erreur réseau.", "error");
    } finally {
      setSaving(false);
    }
  }

  function openNewClass() {
    setCForm({
      id: 0,
      name: "",
      formationId: formations[0]?.id || 0,
      teacherId: 0,
      quranTeacherId: 0,
      room: "",
      schedule: "Lun-Ven : 07h30-09h30 Quran | 10h00-16h30 Atelier",
      maxStudents: 25,
      progressPercent: 0,
      progressNote: "",
    });
    setCModal(true);
  }

  function openEditClass(c: ClassGroup) {
    setCForm({
      id: c.id,
      name: c.name,
      formationId: c.formationId,
      teacherId: c.teacherId || 0,
      quranTeacherId: c.quranTeacherId || 0,
      room: c.room,
      schedule: c.schedule,
      maxStudents: c.maxStudents,
      progressPercent: c.progressPercent,
      progressNote: c.progressNote || "",
    });
    setCModal(true);
  }

  async function saveClassGroup(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const isEdit = cForm.id > 0;
      const res = await apiFetch("/api/formations", {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entity: "classGroup",
          ...cForm,
          teacherId: cForm.teacherId || null,
          quranTeacherId: cForm.quranTeacherId || null,
        }),
      });
      const j = await res.json();
      if (!res.ok) {
        notify(j.error || "Erreur sauvegarde classe.", "error");
        setSaving(false);
        return;
      }
      notify(isEdit ? "Classe mise à jour." : "Classe créée avec succès.");
      setCModal(false);
      await onRefresh();
    } catch {
      notify("Erreur réseau.", "error");
    } finally {
      setSaving(false);
    }
  }

  async function saveEvaluation(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const targetLearner = learnerMap.get(Number(eForm.learnerId));
      const res = await apiFetch("/api/formations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entity: "evaluation",
          ...eForm,
          formationId: targetLearner?.formationId || eForm.formationId,
          classGroupId: targetLearner?.classGroupId || null,
        }),
      });
      const j = await res.json();
      if (!res.ok) {
        notify(j.error || "Erreur évaluation.", "error");
        setSaving(false);
        return;
      }
      notify("Évaluation enregistrée dans le dossier de l'apprenant.");
      setEModal(false);
      await onRefresh();
    } catch {
      notify("Erreur réseau.", "error");
    } finally {
      setSaving(false);
    }
  }

  async function confirmDelete() {
    if (!deleteInfo) return;
    setSaving(true);
    try {
      const res = await apiFetch(
        `/api/formations?entity=${deleteInfo.entity}&id=${deleteInfo.id}`,
        { method: "DELETE" }
      );
      const j = await res.json();
      if (!res.ok) {
        notify(j.error || "Suppression refusée.", "error");
        setSaving(false);
        return;
      }
      notify("Suppression effectuée.");
      setDeleteInfo(null);
      await onRefresh();
    } catch {
      notify("Erreur lors de la suppression.", "error");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* En-tête et sous-navigation */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            Formations, Classes & Évaluations
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Filières métiers + informatique + apprentissage du Saint Quran,
            effectifs, programmes et notes.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setTab("FORMATIONS")}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer ${
              tab === "FORMATIONS"
                ? "bg-emerald-800 text-white"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            <BookOpen className="w-4 h-4" />
            Formations ({formations.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("CLASSES")}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer ${
              tab === "CLASSES"
                ? "bg-emerald-800 text-white"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            <Layers className="w-4 h-4" />
            Classes & Groupes ({classGroups.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("EVALUATIONS")}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer ${
              tab === "EVALUATIONS"
                ? "bg-emerald-800 text-white"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            <Award className="w-4 h-4" />
            Évaluations ({evaluations.length})
          </button>
        </div>
      </div>

      {/* ONGLET 1 : FORMATIONS */}
      {tab === "FORMATIONS" && (
        <div className="space-y-4">
          {canManageFormations && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={openNewFormation}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-bold shadow cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Créer une Formation
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {formations.map((f) => {
              const enrolledCount = learners.filter(
                (l) => !l.isArchived && l.formationId === f.id
              ).length;
              const activeCount = learners.filter(
                (l) =>
                  !l.isArchived &&
                  l.formationId === f.id &&
                  l.status === "ACTIF"
              ).length;
              const leadName = f.leadTeacherId
                ? staffMap.get(f.leadTeacherId)
                : "Non assigné";

              return (
                <div
                  key={f.id}
                  className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <span className="text-[11px] font-mono font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                          {f.code}
                        </span>
                        <DemoBadge isDemo={f.isDemo} />
                        <h3 className="text-base font-bold text-slate-900 mt-1.5">
                          {f.name}
                        </h3>
                      </div>
                      <div className="flex items-center gap-1">
                        {(canManageFormations || canUpdateProgress) && (
                          <button
                            type="button"
                            onClick={() => openEditFormation(f)}
                            className="p-1.5 rounded-lg text-blue-700 hover:bg-blue-50 cursor-pointer"
                            title="Modifier programme / progression"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                        )}
                        {role === "ADMIN" && (
                          <button
                            type="button"
                            onClick={() =>
                              setDeleteInfo({
                                entity: "formation",
                                id: f.id,
                                label: f.name,
                              })
                            }
                            className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                            title="Supprimer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>

                    <p className="text-xs text-slate-600 mt-2 leading-relaxed">
                      {f.description}
                    </p>

                    <div className="mt-3 p-3 rounded-xl bg-emerald-50/60 border border-emerald-100 text-xs">
                      <div className="font-bold text-emerald-900 mb-1">
                        Programme détaillé :
                      </div>
                      <p className="text-slate-700">{f.syllabus}</p>
                      <div className="mt-1.5 text-emerald-800 font-medium">
                        Volet Coranique : {f.quranProgram}
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-200 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between text-xs text-slate-600">
                      <span className="flex items-center gap-1 font-semibold text-slate-800">
                        <Users className="w-3.5 h-3.5 text-emerald-700" />
                        Effectif : {activeCount} actifs ({enrolledCount} inscrits / cap.{" "}
                        {f.capacity})
                      </span>
                      <span>Référent : {leadName}</span>
                    </div>

                    <div>
                      <div className="flex justify-between text-xs mb-1">
                        <span className="text-slate-500">
                          Progression annuelle du programme
                        </span>
                        <span className="font-bold text-emerald-800">
                          {f.progressPercent}%
                        </span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-slate-200 overflow-hidden">
                        <div
                          className="h-full bg-emerald-700 rounded-full"
                          style={{ width: `${f.progressPercent}%` }}
                        />
                      </div>
                    </div>

                    <div className="flex justify-between text-xs text-slate-500">
                      <span>Durée : {f.durationMonths} mois</span>
                      <span className="font-bold text-slate-800">
                        Tarif annuel : {formatFCFA(f.annualFee)}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ONGLET 2 : CLASSES & GROUPES */}
      {tab === "CLASSES" && (
        <div className="space-y-4">
          {canManageFormations && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={openNewClass}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-bold shadow cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Créer une Classe / Groupe
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {classGroups.map((c) => {
              const f = formationMap.get(c.formationId);
              const count = learners.filter(
                (l) => !l.isArchived && l.classGroupId === c.id
              ).length;
              return (
                <div
                  key={c.id}
                  className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3"
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <h3 className="text-base font-bold text-slate-900">
                        {c.name}
                        <DemoBadge isDemo={c.isDemo} />
                      </h3>
                      <p className="text-xs text-emerald-800 font-semibold">
                        {f?.name}
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      {(canManageFormations || canUpdateProgress) && (
                        <button
                          type="button"
                          onClick={() => openEditClass(c)}
                          className="p-1.5 rounded-lg text-blue-700 hover:bg-blue-50 cursor-pointer"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                      )}
                      {role === "ADMIN" && (
                        <button
                          type="button"
                          onClick={() =>
                            setDeleteInfo({
                              entity: "classGroup",
                              id: c.id,
                              label: c.name,
                            })
                          }
                          className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="text-xs text-slate-600 space-y-1">
                    <div>
                      <strong>Salle / Atelier :</strong> {c.room} |{" "}
                      <strong>Effectif :</strong> {count} / {c.maxStudents}
                    </div>
                    <div>
                      <strong>Formateur Métier :</strong>{" "}
                      {c.teacherId ? staffMap.get(c.teacherId) : "Non assigné"}
                    </div>
                    <div>
                      <strong>Encadreur Quran :</strong>{" "}
                      {c.quranTeacherId
                        ? staffMap.get(c.quranTeacherId)
                        : "Non assigné"}
                    </div>
                    <div>
                      <strong>Horaires :</strong> {c.schedule}
                    </div>
                    {c.progressNote && (
                      <div className="text-emerald-800 bg-emerald-50 px-2.5 py-1.5 rounded-lg mt-1">
                        <strong>Suivi :</strong> {c.progressNote} (
                        {c.progressPercent}%)
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ONGLET 3 : ÉVALUATIONS */}
      {tab === "EVALUATIONS" && (
        <div className="space-y-4">
          {canManageEvals && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => {
                  setEForm({
                    ...eForm,
                    learnerId: learners[0]?.id || 0,
                  });
                  setEModal(true);
                }}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-bold shadow cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Enregistrer une Évaluation
              </button>
            </div>
          )}

          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase text-slate-600">
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4">Apprenant</th>
                    <th className="py-3 px-4">Catégorie & Épreuve</th>
                    <th className="py-3 px-4">Note</th>
                    <th className="py-3 px-4">Appréciation</th>
                    {canManageEvals && (
                      <th className="py-3 px-4 text-right">Action</th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {evaluations.map((ev) => {
                    const l = learnerMap.get(ev.learnerId);
                    return (
                      <tr key={ev.id} className="hover:bg-slate-50">
                        <td className="py-3 px-4 text-xs text-slate-600">
                          {ev.evaluationDate}
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-bold text-xs text-slate-900">
                            {l
                              ? `${l.lastName.toUpperCase()} ${l.firstName}`
                              : `#${ev.learnerId}`}
                            <DemoBadge isDemo={ev.isDemo} />
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {l?.matricule}
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 mr-2">
                            {ev.category}
                          </span>
                          <span className="text-xs font-semibold text-slate-800">
                            {ev.title}
                          </span>
                        </td>
                        <td className="py-3 px-4 font-extrabold text-emerald-800">
                          {ev.score} / {ev.maxScore}
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-600">
                          {ev.appreciation || "—"}
                        </td>
                        {canManageEvals && (
                          <td className="py-3 px-4 text-right">
                            <button
                              type="button"
                              onClick={() =>
                                setDeleteInfo({
                                  entity: "evaluation",
                                  id: ev.id,
                                  label: ev.title,
                                })
                              }
                              className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                  {evaluations.length === 0 && (
                    <tr>
                      <td
                        colSpan={6}
                        className="py-8 text-center text-sm text-slate-500"
                      >
                        Aucune évaluation enregistrée.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Modal Formation */}
      {fModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full overflow-hidden">
            <div className="px-6 py-4 bg-emerald-950 text-white flex items-center justify-between">
              <h3 className="font-bold">
                {fForm.id > 0 ? "Modifier la Formation" : "Créer une Formation"}
              </h3>
              <button type="button" onClick={() => setFModal(false)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={saveFormation} className="p-6 space-y-4">
              {canManageFormations && (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Intitulé de la formation *
                      </label>
                      <input
                        required
                        value={fForm.name}
                        onChange={(e) =>
                          setFForm({ ...fForm, name: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Code
                      </label>
                      <input
                        value={fForm.code}
                        onChange={(e) =>
                          setFForm({ ...fForm, code: e.target.value })
                        }
                        placeholder="FORM-..."
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Description *
                    </label>
                    <textarea
                      required
                      rows={2}
                      value={fForm.description}
                      onChange={(e) =>
                        setFForm({ ...fForm, description: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Enseignant référent
                      </label>
                      <select
                        value={fForm.leadTeacherId}
                        onChange={(e) =>
                          setFForm({
                            ...fForm,
                            leadTeacherId: Number(e.target.value),
                          })
                        }
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                      >
                        <option value={0}>Non assigné</option>
                        {staff.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.firstName} {s.lastName}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Capacité max
                      </label>
                      <input
                        type="number"
                        min={1}
                        value={fForm.capacity}
                        onChange={(e) =>
                          setFForm({
                            ...fForm,
                            capacity: Number(e.target.value),
                          })
                        }
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Durée (mois)
                      </label>
                      <input
                        type="number"
                        min={1}
                        value={fForm.durationMonths}
                        onChange={(e) =>
                          setFForm({
                            ...fForm,
                            durationMonths: Number(e.target.value),
                          })
                        }
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                      />
                    </div>
                  </div>
                </>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Programme détaillé (Métier + Informatique) *
                </label>
                <textarea
                  required
                  rows={3}
                  value={fForm.syllabus}
                  onChange={(e) =>
                    setFForm({ ...fForm, syllabus: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Progression du programme : {fForm.progressPercent}%
                </label>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={fForm.progressPercent}
                  onChange={(e) =>
                    setFForm({
                      ...fForm,
                      progressPercent: Number(e.target.value),
                    })
                  }
                  className="w-full accent-emerald-700"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setFModal(false)}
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

      {/* Modal Classe */}
      {cModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-xl w-full overflow-hidden">
            <div className="px-6 py-4 bg-emerald-950 text-white flex items-center justify-between">
              <h3 className="font-bold">
                {cForm.id > 0 ? "Modifier la Classe" : "Nouvelle Classe / Groupe"}
              </h3>
              <button type="button" onClick={() => setCModal(false)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={saveClassGroup} className="p-6 space-y-4">
              {canManageFormations && (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Nom de la classe *
                      </label>
                      <input
                        required
                        value={cForm.name}
                        onChange={(e) =>
                          setCForm({ ...cForm, name: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Formation *
                      </label>
                      <select
                        value={cForm.formationId}
                        onChange={(e) =>
                          setCForm({
                            ...cForm,
                            formationId: Number(e.target.value),
                          })
                        }
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                      >
                        {formations.map((f) => (
                          <option key={f.id} value={f.id}>
                            {f.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Enseignant Métier
                      </label>
                      <select
                        value={cForm.teacherId}
                        onChange={(e) =>
                          setCForm({
                            ...cForm,
                            teacherId: Number(e.target.value),
                          })
                        }
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                      >
                        <option value={0}>Non assigné</option>
                        {staff.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.firstName} {s.lastName}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Encadreur Saint Quran
                      </label>
                      <select
                        value={cForm.quranTeacherId}
                        onChange={(e) =>
                          setCForm({
                            ...cForm,
                            quranTeacherId: Number(e.target.value),
                          })
                        }
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                      >
                        <option value={0}>Non assigné</option>
                        {staff.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.firstName} {s.lastName}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Salle / Atelier *
                      </label>
                      <input
                        required
                        value={cForm.room}
                        onChange={(e) =>
                          setCForm({ ...cForm, room: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Effectif max
                      </label>
                      <input
                        type="number"
                        min={1}
                        value={cForm.maxStudents}
                        onChange={(e) =>
                          setCForm({
                            ...cForm,
                            maxStudents: Number(e.target.value),
                          })
                        }
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Emploi du temps / Horaires *
                    </label>
                    <input
                      required
                      value={cForm.schedule}
                      onChange={(e) =>
                        setCForm({ ...cForm, schedule: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                    />
                  </div>
                </>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Note de suivi pédagogique
                </label>
                <input
                  value={cForm.progressNote}
                  onChange={(e) =>
                    setCForm({ ...cForm, progressNote: e.target.value })
                  }
                  placeholder="Chapitre en cours..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Avancement de la classe : {cForm.progressPercent}%
                </label>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={cForm.progressPercent}
                  onChange={(e) =>
                    setCForm({
                      ...cForm,
                      progressPercent: Number(e.target.value),
                    })
                  }
                  className="w-full accent-emerald-700"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setCModal(false)}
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

      {/* Modal Évaluation */}
      {eModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full overflow-hidden">
            <div className="px-6 py-4 bg-emerald-950 text-white flex items-center justify-between">
              <h3 className="font-bold">Nouvelle Évaluation d&apos;Apprenant</h3>
              <button type="button" onClick={() => setEModal(false)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={saveEvaluation} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Apprenant évalué *
                </label>
                <select
                  required
                  value={eForm.learnerId}
                  onChange={(e) =>
                    setEForm({ ...eForm, learnerId: Number(e.target.value) })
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
                    Catégorie
                  </label>
                  <select
                    value={eForm.category}
                    onChange={(e) =>
                      setEForm({ ...eForm, category: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                  >
                    <option value="METIER">Pratique Métier</option>
                    <option value="INFORMATIQUE">Informatique</option>
                    <option value="QURAN">Saint Quran & Tajwid</option>
                    <option value="EXAMEN_FINAL">Examen Final</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Date
                  </label>
                  <input
                    type="date"
                    required
                    value={eForm.evaluationDate}
                    onChange={(e) =>
                      setEForm({ ...eForm, evaluationDate: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Intitulé de l&apos;épreuve *
                </label>
                <input
                  required
                  value={eForm.title}
                  onChange={(e) =>
                    setEForm({ ...eForm, title: e.target.value })
                  }
                  placeholder="Ex: Examen pratique trimestre 1..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Note obtenue *
                  </label>
                  <input
                    type="number"
                    step="0.25"
                    min={0}
                    max={eForm.maxScore}
                    required
                    value={eForm.score}
                    onChange={(e) =>
                      setEForm({ ...eForm, score: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Barème (sur)
                  </label>
                  <input
                    type="number"
                    min={5}
                    value={eForm.maxScore}
                    onChange={(e) =>
                      setEForm({ ...eForm, maxScore: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Appréciation de l&apos;enseignant
                </label>
                <input
                  value={eForm.appreciation}
                  onChange={(e) =>
                    setEForm({ ...eForm, appreciation: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setEModal(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 text-xs font-semibold"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-xl bg-emerald-800 text-white text-xs font-bold cursor-pointer"
                >
                  Valider la note
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteInfo)}
        title="Confirmer la suppression"
        message={
          deleteInfo
            ? `Confirmez-vous la suppression de « ${deleteInfo.label} » ?`
            : ""
        }
        loading={saving}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteInfo(null)}
      />
    </div>
  );
}
