"use client";

import { apiFetch } from "@/lib/transport";

import React, { useState } from "react";
import {
  FileText,
  Award,
  CreditCard,
  FileDown,
  Printer,
  Archive,
  Plus,
  BookMarked,
  X,
} from "lucide-react";
import {
  BootstrapPayload,
  DOCUMENT_TYPE_LABELS,
} from "@/lib/types";
import { DemoBadge } from "../ui/SharedUi";
import {
  generateEnrollmentRegisterPdf,
  generateLearnerCardPdf,
  generateOfficialDocumentPdf,
} from "@/lib/pdf-generator";

interface AdministrationProps {
  data: BootstrapPayload;
  onRefresh: () => Promise<void>;
  notify: (msg: string, type?: "success" | "error") => void;
}

export default function AdministrationModule({
  data,
  onRefresh,
  notify,
}: AdministrationProps) {
  const {
    settings,
    learners,
    allFormationsCatalog,
    administrativeDocuments,
  } = data;

  const [showArchived, setShowArchived] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [docForm, setDocForm] = useState({
    documentType: "ATTESTATION_FORMATION",
    learnerId: learners[0]?.id || 0,
    title: "Attestation de Formation Professionnelle & Coranique",
    issueDate: new Date().toISOString().slice(0, 10),
    mention: "Bien",
    notes: "",
  });

  const learnerMap = new Map(learners.map((l) => [l.id, l]));
  const formationMap = new Map(allFormationsCatalog.map((f) => [f.id, f]));

  const visibleDocs = administrativeDocuments.filter((d) =>
    showArchived ? d.isArchived : !d.isArchived
  );

  function handleTypeChange(type: string) {
    const defaultTitles: Record<string, string> = {
      ATTESTATION_INSCRIPTION: "Attestation d'Inscription Régulière",
      ATTESTATION_FORMATION: "Attestation de Fréquentation et de Formation",
      CERTIFICAT_FIN_FORMATION: "Certificat Officiel de Fin de Formation",
      CARTE_APPRENANT: "Carte Officielle d'Apprenant AL-HASHIM",
      AUTRE_DOCUMENT: "Note Administrative Officielle",
    };
    setDocForm((prev) => ({
      ...prev,
      documentType: type,
      title: defaultTitles[type] || prev.title,
    }));
  }

  async function issueDocument(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await apiFetch("/api/documents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...docForm,
          learnerId: docForm.learnerId || null,
        }),
      });
      const j = await res.json();
      if (!res.ok) {
        notify(j.error || "Impossible d'émettre ce document.", "error");
        setSaving(false);
        return;
      }
      notify(`Document officiel ${j.document.documentNumber} émis avec succès.`);
      setModalOpen(false);
      await onRefresh();
    } catch {
      notify("Erreur réseau.", "error");
    } finally {
      setSaving(false);
    }
  }

  async function toggleArchive(id: number, current: boolean) {
    try {
      const res = await apiFetch("/api/documents", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, isArchived: !current }),
      });
      if (res.ok) {
        notify(
          current
            ? "Document restauré des archives."
            : "Document classé aux archives officielles."
        );
        await onRefresh();
      }
    } catch {
      notify("Erreur réseau.", "error");
    }
  }

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            Gestion Administrative & Actes Officiels
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Attestations de formation, certificats de fin de formation, cartes
            d&apos;apprenant, registre des inscriptions et archivage PDF.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() =>
              generateEnrollmentRegisterPdf({
                learners: learners.filter((l) => !l.isArchived),
                formations: allFormationsCatalog,
                settings,
              })
            }
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-bold cursor-pointer"
          >
            <BookMarked className="w-4 h-4 text-emerald-700" />
            Registre des Inscriptions PDF
          </button>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-bold shadow cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Émettre Attestation / Certificat
          </button>
        </div>
      </div>

      {/* Génération rapide par type d'acte */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div
          onClick={() => {
            handleTypeChange("ATTESTATION_FORMATION");
            setModalOpen(true);
          }}
          className="bg-white rounded-2xl border border-slate-200 p-5 hover:border-emerald-600 cursor-pointer transition shadow-xs"
        >
          <FileText className="w-6 h-6 text-emerald-700 mb-2" />
          <h3 className="text-sm font-bold text-slate-900">
            Attestations d&apos;Inscription & de Formation
          </h3>
          <p className="text-xs text-slate-500 mt-1">
            Génération officielle signée avec numéro d&apos;enregistrement unique.
          </p>
        </div>

        <div
          onClick={() => {
            handleTypeChange("CERTIFICAT_FIN_FORMATION");
            setModalOpen(true);
          }}
          className="bg-white rounded-2xl border border-slate-200 p-5 hover:border-amber-600 cursor-pointer transition shadow-xs"
        >
          <Award className="w-6 h-6 text-amber-600 mb-2" />
          <h3 className="text-sm font-bold text-slate-900">
            Certificats de Fin de Formation
          </h3>
          <p className="text-xs text-slate-500 mt-1">
            Diplôme officiel format paysage avec bordure dorée et mention.
          </p>
        </div>

        <div
          onClick={() => {
            handleTypeChange("CARTE_APPRENANT");
            setModalOpen(true);
          }}
          className="bg-white rounded-2xl border border-slate-200 p-5 hover:border-blue-600 cursor-pointer transition shadow-xs"
        >
          <CreditCard className="w-6 h-6 text-blue-700 mb-2" />
          <h3 className="text-sm font-bold text-slate-900">
            Cartes d&apos;Apprenant Recto/Verso
          </h3>
          <p className="text-xs text-slate-500 mt-1">
            Badge individuel avec matricule, filière, photo et contact d&apos;urgence.
          </p>
        </div>
      </div>

      {/* Tableau des documents émis & archivés */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900">
            {showArchived
              ? "Archives Administratives Officielles"
              : "Documents Administratifs Actifs"}{" "}
            ({visibleDocs.length})
          </h3>
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={showArchived}
              onChange={(e) => setShowArchived(e.target.checked)}
              className="rounded text-emerald-700"
            />
            Afficher les documents archivés
          </label>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase text-slate-600">
                <th className="py-3 px-4">Référence & Date</th>
                <th className="py-3 px-4">Type de Document</th>
                <th className="py-3 px-4">Bénéficiaire / Intitulé</th>
                <th className="py-3 px-4 text-right">PDF / Impression / Archive</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {visibleDocs.map((docItem) => {
                const l = docItem.learnerId
                  ? learnerMap.get(docItem.learnerId)
                  : undefined;
                const f = l ? formationMap.get(l.formationId) : undefined;
                return (
                  <tr key={docItem.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4">
                      <div className="font-mono text-xs font-bold text-emerald-800">
                        {docItem.documentNumber}
                        <DemoBadge isDemo={docItem.isDemo} />
                      </div>
                      <div className="text-xs text-slate-500">
                        Émis le {docItem.issueDate}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs font-bold text-slate-800">
                      {DOCUMENT_TYPE_LABELS[docItem.documentType] ||
                        docItem.documentType}
                      {docItem.mention && (
                        <span className="ml-2 px-2 py-0.5 rounded bg-amber-100 text-amber-900 text-[10px]">
                          Mention {docItem.mention}
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-xs">
                      {l && (
                        <div className="font-bold text-slate-900">
                          {l.lastName.toUpperCase()} {l.firstName} ({l.matricule})
                        </div>
                      )}
                      <div className="text-slate-600">{docItem.title}</div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            if (
                              docItem.documentType === "CARTE_APPRENANT" &&
                              l
                            ) {
                              generateLearnerCardPdf({
                                learner: l,
                                formation: f,
                                settings,
                                mode: "download",
                              });
                            } else {
                              generateOfficialDocumentPdf({
                                documentRecord: docItem,
                                learner: l,
                                formation: f,
                                settings,
                                mode: "download",
                              });
                            }
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 text-emerald-800 text-xs font-bold cursor-pointer"
                        >
                          <FileDown className="w-3.5 h-3.5" />
                          PDF
                        </button>
                        <button
                          type="button"
                          title="Imprimer"
                          onClick={() => {
                            if (
                              docItem.documentType === "CARTE_APPRENANT" &&
                              l
                            ) {
                              generateLearnerCardPdf({
                                learner: l,
                                formation: f,
                                settings,
                                mode: "print",
                              });
                            } else {
                              generateOfficialDocumentPdf({
                                documentRecord: docItem,
                                learner: l,
                                formation: f,
                                settings,
                                mode: "print",
                              });
                            }
                          }}
                          className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer"
                        >
                          <Printer className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          title={
                            docItem.isArchived
                              ? "Désarchiver"
                              : "Archiver ce document"
                          }
                          onClick={() =>
                            toggleArchive(docItem.id, docItem.isArchived)
                          }
                          className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer"
                        >
                          <Archive className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {visibleDocs.length === 0 && (
                <tr>
                  <td
                    colSpan={4}
                    className="py-8 text-center text-sm text-slate-500"
                  >
                    Aucun document dans cette vue.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal d'émission d'un acte officiel */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full overflow-hidden">
            <div className="px-6 py-4 bg-emerald-950 text-white flex justify-between">
              <h3 className="font-bold">Émettre un Document Officiel</h3>
              <button type="button" onClick={() => setModalOpen(false)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={issueDocument} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Nature du document *
                </label>
                <select
                  value={docForm.documentType}
                  onChange={(e) => handleTypeChange(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                >
                  {Object.entries(DOCUMENT_TYPE_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Apprenant concerné
                </label>
                <select
                  value={docForm.learnerId}
                  onChange={(e) =>
                    setDocForm({
                      ...docForm,
                      learnerId: Number(e.target.value),
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                >
                  <option value={0}>Document général (sans apprenant)</option>
                  {learners.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.matricule} — {l.lastName.toUpperCase()} {l.firstName}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Intitulé officiel *
                </label>
                <input
                  required
                  value={docForm.title}
                  onChange={(e) =>
                    setDocForm({ ...docForm, title: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Date de délivrance
                  </label>
                  <input
                    type="date"
                    value={docForm.issueDate}
                    onChange={(e) =>
                      setDocForm({ ...docForm, issueDate: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                {docForm.documentType === "CERTIFICAT_FIN_FORMATION" && (
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Mention obtenue
                    </label>
                    <select
                      value={docForm.mention}
                      onChange={(e) =>
                        setDocForm({ ...docForm, mention: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                    >
                      <option value="Honorable">Honorable</option>
                      <option value="Assez Bien">Assez Bien</option>
                      <option value="Bien">Bien</option>
                      <option value="Très Bien">Très Bien</option>
                      <option value="Excellence">Excellence</option>
                    </select>
                  </div>
                )}
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Observations complémentaires
                </label>
                <textarea
                  rows={2}
                  value={docForm.notes}
                  onChange={(e) =>
                    setDocForm({ ...docForm, notes: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 text-xs font-semibold"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-xl bg-emerald-800 text-white text-xs font-bold cursor-pointer"
                >
                  Enregistrer & Générer
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
