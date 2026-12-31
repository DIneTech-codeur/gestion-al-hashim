"use client";

import { generateCards } from "@/lib/cards";
import SuiviModal from "./SuiviModal";
import { apiFetch, isStandalone } from "@/lib/transport";

import React, { useState, useMemo } from "react";
import {
  UserPlus,
  Search,
  FileDown,
  Printer,
  Eye,
  Edit3,
  Archive,
  Trash2,
  CreditCard,
  Upload,
  X,
  Download,
} from "lucide-react";
import {
  BootstrapPayload,
  Learner,
  computeLearnerFinance,
  formatFCFA,
} from "@/lib/types";
import { ACTION_PERMISSIONS } from "@/lib/permissions";
import {
  ConfirmDialog,
  DemoBadge,
  LearnerStatusBadge,
  PaginationBar,
  exportRowsToCsv,
} from "../ui/SharedUi";
import {
  generateEnrollmentRegisterPdf,
  generateLearnerCardPdf,
  generateLearnerSheetPdf,
} from "@/lib/pdf-generator";

interface LearnersModuleProps {
  data: BootstrapPayload;
  openOnMount?: boolean;
  openLearnerId?: number | null;
  onRefresh: () => Promise<void>;
  notify: (msg: string, type?: "success" | "error") => void;
}

const INITIAL_FORM = {
  id: 0,
  firstName: "",
  lastName: "",
  gender: "M",
  birthDate: "2006-01-01",
  birthPlace: "Djougou",
  nationality: "Béninoise",
  photoDataUrl: "",
  address: "",
  phone: "",
  guardianName: "",
  guardianRelation: "Père",
  guardianPhone: "",
  guardianProfession: "",
  guardianAddress: "",
  emergencyContactName: "",
  emergencyContactPhone: "",
  formationId: 0,
  classGroupId: 0,
  enrollmentDate: new Date().toISOString().slice(0, 10),
  isReinscription: false,
  status: "ACTIF",
  previousSchooling: "",
  quranLevel: "Juz Amma - Initiation Tajwid",
  administrativeNotes: "",
  discountAmount: 0,
  discountReason: "",
  needsBoarding: false,
};

export default function LearnersModule({
  openOnMount = false,
  openLearnerId = null,
  data,
  onRefresh,
  notify,
}: LearnersModuleProps) {
  const {
    user,
    settings,
    formations,
    allFormationsCatalog,
    classGroups,
    learners,
    payments,
    evaluations,
    learnerAttendance,
  } = data;

  const role = user.role;
  const [suivi, setSuivi] = React.useState<BootstrapPayload["learners"][number] | null>(null);
  const canEdit = ACTION_PERMISSIONS.createOrEditLearner(role);
  const canGrantDiscount = ACTION_PERMISSIONS.grantLearnerDiscount(role);
  const canSeeFinances = role === "ADMIN" || role === "COMPTABLE";

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [formationFilter, setFormationFilter] = useState("ALL");
  const [showArchived, setShowArchived] = useState(false);
  const [page, setPage] = useState(1);
  const pageSize = 8;

  const [formOpen, setFormOpen] = useState(openOnMount && canEdit);
  const [formData, setFormData] = useState({
    ...INITIAL_FORM,
    formationId: formations[0]?.id || 0,
  });
  const [saving, setSaving] = useState(false);

  const [detailLearner, setDetailLearner] = useState<Learner | null>(
    () => learners.find((l) => l.id === openLearnerId) ?? null
  );
  const [deleteTarget, setDeleteTarget] = useState<Learner | null>(null);
  const [deleting, setDeleting] = useState(false);

  const formationMap = useMemo(
    () => new Map(allFormationsCatalog.map((f) => [f.id, f])),
    [allFormationsCatalog]
  );
  const classMap = useMemo(
    () => new Map(classGroups.map((c) => [c.id, c])),
    [classGroups]
  );

  const filteredLearners = useMemo(() => {
    return learners.filter((l) => {
      if (!showArchived && l.isArchived) return false;
      if (showArchived && !l.isArchived) return false;
      if (statusFilter !== "ALL" && l.status !== statusFilter) return false;
      if (
        formationFilter !== "ALL" &&
        l.formationId !== Number(formationFilter)
      ) {
        return false;
      }
      if (search.trim()) {
        const q = search.toLowerCase();
        const hay = `${l.matricule} ${l.firstName} ${l.lastName} ${l.guardianName} ${l.guardianPhone} ${l.address}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [learners, showArchived, statusFilter, formationFilter, search]);

  const paginated = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filteredLearners.slice(start, start + pageSize);
  }, [filteredLearners, page]);

  function openCreateModal() {
    setFormData({
      ...INITIAL_FORM,
      formationId: allFormationsCatalog[0]?.id || 0,
      enrollmentDate: new Date().toISOString().slice(0, 10),
    });
    setFormOpen(true);
  }

  function openEditModal(l: Learner) {
    setFormData({
      id: l.id,
      firstName: l.firstName,
      lastName: l.lastName,
      gender: l.gender,
      birthDate: l.birthDate,
      birthPlace: l.birthPlace,
      nationality: l.nationality,
      photoDataUrl: l.photoDataUrl || "",
      address: l.address,
      phone: l.phone || "",
      guardianName: l.guardianName,
      guardianRelation: l.guardianRelation,
      guardianPhone: l.guardianPhone,
      guardianProfession: l.guardianProfession || "",
      guardianAddress: l.guardianAddress || "",
      emergencyContactName: l.emergencyContactName,
      emergencyContactPhone: l.emergencyContactPhone,
      formationId: l.formationId,
      classGroupId: l.classGroupId || 0,
      enrollmentDate: l.enrollmentDate,
      isReinscription: l.isReinscription,
      status: l.status,
      previousSchooling: l.previousSchooling || "",
      quranLevel: l.quranLevel,
      administrativeNotes: l.administrativeNotes || "",
      discountAmount: l.discountAmount || 0,
      discountReason: l.discountReason || "",
      needsBoarding: l.needsBoarding,
    });
    setFormOpen(true);
  }

  function handlePhotoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const maxSide = 260;
        let w = img.width;
        let h = img.height;
        if (w > h && w > maxSide) {
          h = Math.round((h * maxSide) / w);
          w = maxSide;
        } else if (h >= w && h > maxSide) {
          w = Math.round((w * maxSide) / h);
          h = maxSide;
        }
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.drawImage(img, 0, 0, w, h);
          const compressed = canvas.toDataURL("image/jpeg", 0.82);
          setFormData((prev) => ({ ...prev, photoDataUrl: compressed }));
        }
      };
      if (typeof reader.result === "string") {
        img.src = reader.result;
      }
    };
    reader.readAsDataURL(file);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const isEdit = formData.id > 0;
      const res = await apiFetch("/api/learners", {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...formData,
          classGroupId: formData.classGroupId || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        notify(json.error || "Erreur lors de l'enregistrement.", "error");
        setSaving(false);
        return;
      }
      notify(
        isEdit
          ? `Dossier ${json.learner.matricule} mis à jour avec succès.`
          : `Apprenant inscrit avec le matricule unique ${json.learner.matricule}.`
      );
      setFormOpen(false);
      await onRefresh();
    } catch {
      notify("Erreur réseau lors de la sauvegarde.", "error");
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleArchive(l: Learner) {
    try {
      const res = await apiFetch("/api/learners", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: l.id, isArchived: !l.isArchived }),
      });
      if (!res.ok) {
        const j = await res.json();
        notify(j.error || "Erreur d'archivage", "error");
        return;
      }
      notify(
        l.isArchived
          ? `Dossier ${l.matricule} restauré depuis les archives.`
          : `Dossier ${l.matricule} archivé en sécurité.`
      );
      await onRefresh();
    } catch {
      notify("Erreur lors de l'archivage.", "error");
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await apiFetch(
        `/api/learners?id=${deleteTarget.id}`,
        { method: "DELETE" }
      );
      const j = await res.json();
      if (!res.ok) {
        notify(j.error || "Suppression refusée.", "error");
        setDeleting(false);
        return;
      }
      notify(`Dossier ${deleteTarget.matricule} supprimé définitivement.`);
      setDeleteTarget(null);
      if (detailLearner?.id === deleteTarget.id) setDetailLearner(null);
      await onRefresh();
    } catch {
      notify("Erreur lors de la suppression.", "error");
    } finally {
      setDeleting(false);
    }
  }

  function exportCsv() {
    exportRowsToCsv(
      `Apprenants_AL_HASHIM_${new Date().toISOString().slice(0, 10)}.csv`,
      [
        "Matricule",
        "Nom",
        "Prénoms",
        "Sexe",
        "Date Naissance",
        "Lieu Naissance",
        "Formation",
        "Tuteur",
        "Téléphone Tuteur",
        "Contact Urgence",
        "Date Inscription",
        "Statut",
        "Interne",
      ],
      filteredLearners.map((l) => [
        l.matricule,
        l.lastName,
        l.firstName,
        l.gender,
        l.birthDate,
        l.birthPlace,
        formationMap.get(l.formationId)?.name || "",
        l.guardianName,
        l.guardianPhone,
        `${l.emergencyContactName} (${l.emergencyContactPhone})`,
        l.enrollmentDate,
        l.status,
        l.needsBoarding ? "Oui" : "Non",
      ])
    );
  }

  return (
    <div className="space-y-6">
      {/* En-tête d'actions */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            Gestion des Apprenants ({filteredLearners.length})
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Inscriptions, matricules automatiques, dossiers complets, fiches PDF et
            cartes d&apos;apprenant.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() =>
              generateEnrollmentRegisterPdf({
                learners: filteredLearners,
                formations: allFormationsCatalog,
                settings,
              })
            }
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer"
          >
            <FileDown className="w-4 h-4 text-emerald-700" />
            Registre PDF
          </button>
          <button
            type="button"
            onClick={exportCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer"
          >
            <Download className="w-4 h-4 text-slate-600" />
            Exporter CSV
          </button>
          {canEdit && (
          <button
            type="button"
            onClick={() => void generateCards(filteredLearners.map((l) => ({ kind: "APPRENANT", firstName: l.firstName, lastName: l.lastName, code: l.matricule, line: data.formations.find((f) => f.id === l.formationId)?.name || "", photo: l.photoDataUrl })), data.settings)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 text-xs font-bold cursor-pointer"
          >
            Planche de cartes A4
          </button>
          )}
          {canEdit && (
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-bold shadow cursor-pointer"
            >
              <UserPlus className="w-4 h-4" />
              Inscrire un Apprenant
            </button>
          )}
        </div>
      </div>

      {/* Barre de recherche et filtres */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs grid grid-cols-1 md:grid-cols-12 gap-3">
        <div className="md:col-span-5 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Rechercher par matricule, nom, prénom, parent, téléphone..."
            className="w-full pl-10 pr-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-700"
          />
        </div>
        <div className="md:col-span-3">
          <select
            value={formationFilter}
            onChange={(e) => {
              setFormationFilter(e.target.value);
              setPage(1);
            }}
            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
          >
            <option value="ALL">Toutes les formations</option>
            {allFormationsCatalog.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </select>
        </div>
        <div className="md:col-span-2">
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
          >
            <option value="ALL">Tous statuts</option>
            <option value="ACTIF">Actif</option>
            <option value="SUSPENDU">Suspendu</option>
            <option value="DIPLOME">Diplômé</option>
            <option value="ABANDONNE">Abandonné</option>
          </select>
        </div>
        <div className="md:col-span-2 flex items-center">
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={showArchived}
              onChange={(e) => {
                setShowArchived(e.target.checked);
                setPage(1);
              }}
              className="rounded border-slate-300 text-emerald-700 focus:ring-emerald-700"
            />
            Voir archivés
          </label>
        </div>
      </div>

      {/* Tableau des apprenants */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                <th className="py-3.5 px-4">Apprenant & Matricule</th>
                <th className="py-3.5 px-4">Formation & Classe</th>
                <th className="py-3.5 px-4">Parent / Tuteur</th>
                <th className="py-3.5 px-4">Statut</th>
                {canSeeFinances && <th className="py-3.5 px-4">Solde Restant</th>}
                <th className="py-3.5 px-4 text-right">Actions & PDF</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {paginated.map((l) => {
                const f = formationMap.get(l.formationId);
                const c = l.classGroupId ? classMap.get(l.classGroupId) : undefined;
                const lPays = payments.filter((p) => p.learnerId === l.id);
                const lEvals = evaluations.filter((e) => e.learnerId === l.id);
                const fin = canSeeFinances
                  ? computeLearnerFinance(l, lPays, settings, f)
                  : null;

                return (
                  <tr key={l.id} className="hover:bg-slate-50/80 transition">
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-3">
                        {l.photoDataUrl ? (
                          <img
                            loading="lazy"
                            src={l.photoDataUrl}
                            alt={l.firstName}
                            className="w-10 h-10 rounded-full object-cover border border-emerald-300 shrink-0"
                          />
                        ) : (
                          <div className="w-10 h-10 rounded-full bg-emerald-100 text-emerald-800 font-bold text-xs flex items-center justify-center shrink-0">
                            {l.firstName.charAt(0)}
                            {l.lastName.charAt(0)}
                          </div>
                        )}
                        <div>
                          <div className="font-bold text-slate-900 flex items-center flex-wrap">
                            <span>
                              {l.lastName.toUpperCase()} {l.firstName}
                            </span>
                            <DemoBadge isDemo={l.isDemo} />
                          </div>
                          <div className="text-xs font-mono text-emerald-800 font-semibold">
                            {l.matricule} •{" "}
                            <span className="font-sans text-slate-500">
                              {l.needsBoarding ? "Interne" : "Externe"}
                            </span>
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-slate-800 text-xs">
                        {f?.name || "—"}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        {c?.name || "Groupe général"} • Inscrit le {l.enrollmentDate}
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="text-xs font-semibold text-slate-800">
                        {l.guardianName} ({l.guardianRelation})
                      </div>
                      <div className="text-xs text-slate-500">{l.guardianPhone}</div>
                    </td>
                    <td className="py-3.5 px-4">
                      <LearnerStatusBadge status={l.status} />
                    </td>
                    {canSeeFinances && fin && (
                      <td className="py-3.5 px-4">
                        {fin.remainingDue === 0 ? (
                          <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2 py-1 rounded-lg border border-emerald-200">
                            Soldé (0 FCFA)
                          </span>
                        ) : (
                          <div>
                            <div className="text-xs font-bold text-amber-800">
                              {formatFCFA(fin.remainingDue)}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              Payé : {formatFCFA(fin.totalPaid)}
                            </div>
                          </div>
                        )}
                      </td>
                    )}
                    <td className="py-3.5 px-4">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          title="Consulter le dossier complet"
                          onClick={() => setDetailLearner(l)}
                          className="p-1.5 rounded-lg text-slate-600 hover:text-emerald-800 hover:bg-emerald-50 cursor-pointer"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        {data.feeStatus && (
                          <span className={`px-2 py-1 rounded-lg text-[11px] font-bold ${data.feeStatus[l.id] ? "bg-green-50 text-green-800" : "bg-rose-50 text-rose-700"}`}>
                            {data.feeStatus[l.id] ? "À jour" : "Impayé"}
                          </span>
                        )}
                        {role !== "COMPTABLE" && (
                          <button type="button" onClick={() => setSuivi(l)} className="px-2 py-1 rounded-lg border border-emerald-800 text-emerald-800 text-[11px] font-bold cursor-pointer">
                            Suivi
                          </button>
                        )}
                        <button
                          type="button"
                          title="Télécharger la Fiche Individuelle PDF"
                          onClick={() =>
                            generateLearnerSheetPdf({
                              learner: l,
                              formation: f,
                              className: c?.name,
                              payments: lPays,
                              evaluations: lEvals,
                              settings,
                              mode: "download",
                            })
                          }
                          className="p-1.5 rounded-lg text-emerald-700 hover:bg-emerald-50 cursor-pointer"
                        >
                          <FileDown className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          title="Imprimer la Fiche Individuelle"
                          onClick={() =>
                            generateLearnerSheetPdf({
                              learner: l,
                              formation: f,
                              className: c?.name,
                              payments: lPays,
                              evaluations: lEvals,
                              settings,
                              mode: "print",
                            })
                          }
                          className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer"
                        >
                          <Printer className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          title="Carte d'Apprenant PDF"
                          onClick={() =>
                            generateLearnerCardPdf({
                              learner: l,
                              formation: f,
                              settings,
                            })
                          }
                          className="p-1.5 rounded-lg text-amber-700 hover:bg-amber-50 cursor-pointer"
                        >
                          <CreditCard className="w-4 h-4" />
                        </button>
                        {canEdit && (
                          <>
                            <button
                              type="button"
                              title="Modifier le dossier"
                              onClick={() => openEditModal(l)}
                              className="p-1.5 rounded-lg text-blue-700 hover:bg-blue-50 cursor-pointer"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              title={
                                l.isArchived
                                  ? "Restaurer des archives"
                                  : "Archiver le dossier"
                              }
                              onClick={() => handleToggleArchive(l)}
                              className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer"
                            >
                              <Archive className="w-4 h-4" />
                            </button>
                          </>
                        )}
                        {role === "ADMIN" && (
                          <button
                            type="button"
                            title="Supprimer définitivement (Direction)"
                            onClick={() => setDeleteTarget(l)}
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
              {paginated.length === 0 && (
                <tr>
                  <td
                    colSpan={canSeeFinances ? 6 : 5}
                    className="py-10 text-center text-sm text-slate-500"
                  >
                    Aucun apprenant ne correspond aux critères de recherche.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <PaginationBar
          currentPage={page}
          totalItems={filteredLearners.length}
          pageSize={pageSize}
          onPageChange={setPage}
        />
      </div>

      {/* Modal d'inscription / édition complète */}
      {formOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-4xl w-full my-8 overflow-hidden">
            <div className="px-6 py-4 bg-emerald-950 text-white flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold">
                  {formData.id > 0
                    ? "Modifier le dossier de l'apprenant"
                    : "Nouvelle Inscription Complète d'Apprenant"}
                </h3>
                <p className="text-xs text-emerald-200">
                  {formData.id > 0
                    ? isStandalone ? "Dossier fictif sur cet appareil" : "Modification du dossier"
                    : "Un matricule unique ALH-AAAA-XXXX sera généré automatiquement"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="p-1.5 rounded-lg hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={handleSave}
              className="p-6 max-h-[80vh] overflow-y-auto space-y-6"
            >
              {/* Photo + Identité */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
                <div className="md:col-span-3 flex flex-col items-center p-4 rounded-xl bg-slate-50 border border-slate-200">
                  {formData.photoDataUrl ? (
                    <img
                      src={formData.photoDataUrl}
                      alt="Aperçu"
                      className="w-24 h-28 object-cover rounded-xl border border-emerald-400 mb-2"
                    />
                  ) : (
                    <div className="w-24 h-28 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center text-xs font-bold mb-2 text-center px-2">
                      Photo Identité
                    </div>
                  )}
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    Choisir photo
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handlePhotoUpload}
                      className="hidden"
                    />
                  </label>
                </div>

                <div className="md:col-span-9 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Nom de famille *
                    </label>
                    <input
                      required
                      value={formData.lastName}
                      onChange={(e) =>
                        setFormData({ ...formData, lastName: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Prénom(s) *
                    </label>
                    <input
                      required
                      value={formData.firstName}
                      onChange={(e) =>
                        setFormData({ ...formData, firstName: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Sexe *
                    </label>
                    <select
                      value={formData.gender}
                      onChange={(e) =>
                        setFormData({ ...formData, gender: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                    >
                      <option value="M">Masculin</option>
                      <option value="F">Féminin</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Date de naissance *
                    </label>
                    <input
                      type="date"
                      required
                      value={formData.birthDate}
                      onChange={(e) =>
                        setFormData({ ...formData, birthDate: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Lieu de naissance *
                    </label>
                    <input
                      required
                      value={formData.birthPlace}
                      onChange={(e) =>
                        setFormData({ ...formData, birthPlace: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Téléphone personnel
                    </label>
                    <input
                      value={formData.phone}
                      onChange={(e) =>
                        setFormData({ ...formData, phone: e.target.value })
                      }
                      placeholder="+229 01..."
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Adresse complète de résidence *
                    </label>
                    <input
                      required
                      value={formData.address}
                      onChange={(e) =>
                        setFormData({ ...formData, address: e.target.value })
                      }
                      placeholder="Quartier, Ville..."
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                    />
                  </div>
                </div>
              </div>

              {/* Parents / Tuteurs & Urgence */}
              <div className="pt-4 border-t border-slate-200">
                <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-800 mb-3">
                  Coordonnées du Parent / Tuteur & Contact d&apos;Urgence
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Nom complet du Parent/Tuteur *
                    </label>
                    <input
                      required
                      value={formData.guardianName}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          guardianName: e.target.value,
                        })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Lien de parenté
                    </label>
                    <select
                      value={formData.guardianRelation}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          guardianRelation: e.target.value,
                        })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                    >
                      <option value="Père">Père</option>
                      <option value="Mère">Mère</option>
                      <option value="Oncle">Oncle</option>
                      <option value="Tante">Tante</option>
                      <option value="Tuteur légal">Tuteur légal</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Téléphone du Parent/Tuteur *
                    </label>
                    <input
                      required
                      value={formData.guardianPhone}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          guardianPhone: e.target.value,
                        })
                      }
                      placeholder="+229 01..."
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Profession du Tuteur
                    </label>
                    <input
                      value={formData.guardianProfession}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          guardianProfession: e.target.value,
                        })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Personne à prévenir (Urgence) *
                    </label>
                    <input
                      required
                      value={formData.emergencyContactName}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          emergencyContactName: e.target.value,
                        })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Téléphone d&apos;Urgence *
                    </label>
                    <input
                      required
                      value={formData.emergencyContactPhone}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          emergencyContactPhone: e.target.value,
                        })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                    />
                  </div>
                </div>
              </div>

              {/* Formation, Statut & Historique */}
              <div className="pt-4 border-t border-slate-200">
                <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-800 mb-3">
                  Formation Choisie, Statut & Parcours Scolaire/Coranique
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Formation choisie *
                    </label>
                    <select
                      required
                      value={formData.formationId}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          formationId: Number(e.target.value),
                          classGroupId: 0,
                        })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                    >
                      {allFormationsCatalog.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Classe / Groupe
                    </label>
                    <select
                      value={formData.classGroupId}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          classGroupId: Number(e.target.value),
                        })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                    >
                      <option value={0}>Non affecté / Général</option>
                      {classGroups
                        .filter((c) => c.formationId === formData.formationId)
                        .map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Date d&apos;inscription *
                    </label>
                    <input
                      type="date"
                      required
                      value={formData.enrollmentDate}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          enrollmentDate: e.target.value,
                        })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Statut académique *
                    </label>
                    <select
                      value={formData.status}
                      onChange={(e) =>
                        setFormData({ ...formData, status: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                    >
                      <option value="ACTIF">Actif</option>
                      <option value="SUSPENDU">Suspendu</option>
                      <option value="DIPLOME">Diplômé</option>
                      <option value="ABANDONNE">Abandonné</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Niveau Saint Quran à l&apos;entrée
                    </label>
                    <input
                      value={formData.quranLevel}
                      onChange={(e) =>
                        setFormData({ ...formData, quranLevel: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Scolarité antérieure
                    </label>
                    <input
                      value={formData.previousSchooling}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          previousSchooling: e.target.value,
                        })
                      }
                      placeholder="Ex: BEPC, CEP, Apprentissage..."
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                    />
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap gap-6">
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formData.needsBoarding}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          needsBoarding: e.target.checked,
                        })
                      }
                      className="rounded text-emerald-700"
                    />
                    Hébergé à l&apos;internat du centre (Chambre + Repas)
                  </label>
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formData.isReinscription}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          isReinscription: e.target.checked,
                        })
                      }
                      className="rounded text-emerald-700"
                    />
                    Réinscription (Ancien apprenant)
                  </label>
                </div>

                {canGrantDiscount && (
                  <div className="mt-4 p-3.5 rounded-xl bg-amber-50 border border-amber-200 grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-amber-900 mb-1">
                        Remise exceptionnelle Direction (FCFA)
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={formData.discountAmount}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            discountAmount: Number(e.target.value),
                          })
                        }
                        className="w-full px-3 py-1.5 rounded-lg border border-amber-300 bg-white text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-amber-900 mb-1">
                        Motif d&apos;autorisation de la remise
                      </label>
                      <input
                        value={formData.discountReason}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            discountReason: e.target.value,
                          })
                        }
                        placeholder="Ex: Bourse sociale orphelin..."
                        className="w-full px-3 py-1.5 rounded-lg border border-amber-300 bg-white text-sm"
                      />
                    </div>
                  </div>
                )}

                <div className="mt-3">
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Observations & Historique administratif
                  </label>
                  <textarea
                    rows={2}
                    value={formData.administrativeNotes}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        administrativeNotes: e.target.value,
                      })
                    }
                    placeholder="Pièces fournies, observations disciplinaires ou médicales..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              </div>

              <div className="pt-4 border-t border-slate-200 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2.5 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-bold shadow disabled:opacity-50 cursor-pointer"
                >
                  {saving
                    ? "Enregistrement..."
                    : formData.id > 0
                    ? "Enregistrer les modifications"
                    : "Valider l'inscription"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Consultation Fiche Individuelle Détaillée */}
      {detailLearner && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-3xl w-full my-8 overflow-hidden">
            <div className="px-6 py-4 bg-emerald-950 text-white flex items-center justify-between">
              <div>
                <div className="text-xs text-amber-300 font-mono">
                  {detailLearner.matricule}
                </div>
                <h3 className="text-lg font-bold">
                  {detailLearner.lastName.toUpperCase()} {detailLearner.firstName}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setDetailLearner(null)}
                className="p-1.5 rounded-lg hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 max-h-[78vh] overflow-y-auto space-y-5 text-sm">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-50 p-4 rounded-xl border border-slate-200">
                <div>
                  <span className="text-xs text-slate-500 block">
                    Naissance & Nationalité
                  </span>
                  <strong>
                    {detailLearner.birthDate} à {detailLearner.birthPlace} (
                    {detailLearner.nationality})
                  </strong>
                </div>
                <div>
                  <span className="text-xs text-slate-500 block">
                    Formation & Statut
                  </span>
                  <strong>
                    {formationMap.get(detailLearner.formationId)?.name} —{" "}
                    {detailLearner.status}
                  </strong>
                </div>
                <div>
                  <span className="text-xs text-slate-500 block">
                    Parent / Tuteur
                  </span>
                  <strong>
                    {detailLearner.guardianName} ({detailLearner.guardianPhone})
                  </strong>
                </div>
                <div>
                  <span className="text-xs text-slate-500 block">
                    Contact d&apos;Urgence
                  </span>
                  <strong>
                    {detailLearner.emergencyContactName} (
                    {detailLearner.emergencyContactPhone})
                  </strong>
                </div>
                <div>
                  <span className="text-xs text-slate-500 block">
                    Niveau Quran & Antécédents
                  </span>
                  <strong>
                    {detailLearner.quranLevel} |{" "}
                    {detailLearner.previousSchooling || "N/R"}
                  </strong>
                </div>
                <div>
                  <span className="text-xs text-slate-500 block">
                    Notes administratives
                  </span>
                  <span>
                    {detailLearner.administrativeNotes || "Aucune note particulière"}
                  </span>
                </div>
              </div>

              {/* Résumé assiduité & évaluations */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl border border-slate-200">
                  <h4 className="text-xs font-bold uppercase text-emerald-800 mb-2">
                    Historique des Présences
                  </h4>
                  {(() => {
                    const recs = learnerAttendance.filter(
                      (a) => a.learnerId === detailLearner.id
                    );
                    const pres = recs.filter((r) => r.status === "PRESENT").length;
                    const abs = recs.filter((r) => r.status === "ABSENT").length;
                    const ret = recs.filter((r) => r.status === "RETARD").length;
                    return (
                      <p className="text-xs text-slate-700">
                        <strong>{pres}</strong> présence(s),{" "}
                        <strong>{ret}</strong> retard(s),{" "}
                        <strong className="text-rose-700">{abs}</strong> absence(s)
                      </p>
                    );
                  })()}
                </div>
                <div className="p-4 rounded-xl border border-slate-200">
                  <h4 className="text-xs font-bold uppercase text-emerald-800 mb-2">
                    Évaluations ({evaluations.filter((e) => e.learnerId === detailLearner.id).length})
                  </h4>
                  <div className="space-y-1 max-h-24 overflow-y-auto">
                    {evaluations
                      .filter((e) => e.learnerId === detailLearner.id)
                      .map((ev) => (
                        <div
                          key={ev.id}
                          className="text-xs flex justify-between text-slate-700"
                        >
                          <span className="truncate pr-2">{ev.title}</span>
                          <strong>
                            {ev.score}/{ev.maxScore}
                          </strong>
                        </div>
                      ))}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap justify-end gap-2.5 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() =>
                    generateLearnerCardPdf({
                      learner: detailLearner,
                      formation: formationMap.get(detailLearner.formationId),
                      settings,
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-100 text-amber-900 font-bold text-xs cursor-pointer"
                >
                  <CreditCard className="w-4 h-4" />
                  Carte d&apos;Apprenant PDF
                </button>
                <button
                  type="button"
                  onClick={() =>
                    generateLearnerSheetPdf({
                      learner: detailLearner,
                      formation: formationMap.get(detailLearner.formationId),
                      className: detailLearner.classGroupId
                        ? classMap.get(detailLearner.classGroupId)?.name
                        : undefined,
                      payments: payments.filter(
                        (p) => p.learnerId === detailLearner.id
                      ),
                      evaluations: evaluations.filter(
                        (e) => e.learnerId === detailLearner.id
                      ),
                      settings,
                      mode: "print",
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 text-slate-800 font-bold text-xs cursor-pointer"
                >
                  <Printer className="w-4 h-4" />
                  Imprimer Fiche
                </button>
                <button
                  type="button"
                  onClick={() =>
                    generateLearnerSheetPdf({
                      learner: detailLearner,
                      formation: formationMap.get(detailLearner.formationId),
                      className: detailLearner.classGroupId
                        ? classMap.get(detailLearner.classGroupId)?.name
                        : undefined,
                      payments: payments.filter(
                        (p) => p.learnerId === detailLearner.id
                      ),
                      evaluations: evaluations.filter(
                        (e) => e.learnerId === detailLearner.id
                      ),
                      settings,
                      mode: "download",
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-800 text-white font-bold text-xs cursor-pointer"
                >
                  <FileDown className="w-4 h-4" />
                  Télécharger Fiche PDF
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation avant suppression définitive */}
      {suivi && <SuiviModal data={data} learner={suivi} notify={notify} onClose={() => setSuivi(null)} />}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Confirmer la suppression définitive"
        message={
          deleteTarget
            ? `Voulez-vous vraiment supprimer définitivement le dossier de ${deleteTarget.firstName} ${deleteTarget.lastName} (${deleteTarget.matricule}) ? Pour conserver l'historique, l'archivage est recommandé.`
            : ""
        }
        confirmLabel="Supprimer définitivement"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
