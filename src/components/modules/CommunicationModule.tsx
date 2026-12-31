"use client";

import { apiFetch, isStandalone } from "@/lib/transport";

import React, { useState } from "react";
import {
  Megaphone,
  Plus,
  Phone,
  Pin,
  Trash2,
  Users,
  Search,
  Download,
  X,
} from "lucide-react";
import { BootstrapPayload } from "@/lib/types";
import { DemoBadge, exportRowsToCsv } from "../ui/SharedUi";

interface CommunicationProps {
  data: BootstrapPayload;
  onRefresh: () => Promise<void>;
  notify: (msg: string, type?: "success" | "error") => void;
}

export default function CommunicationModule({
  data,
  onRefresh,
  notify,
}: CommunicationProps) {
  const { user, announcements, learners, allFormationsCatalog } = data;
  const canDelete = user.role === "ADMIN" || user.role === "SECRETARIAT";

  const [tab, setTab] = useState<"ANNOUNCEMENTS" | "GUARDIAN_CONTACTS">(
    "ANNOUNCEMENTS"
  );
  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    title: "",
    content: "",
    category: "ANNONCE_INTERNE",
    targetAudience: "TOUS",
    isPinned: false,
  });

  const formationMap = new Map(
    allFormationsCatalog.map((f) => [f.id, f.name])
  );

  async function publish(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await apiFetch("/api/communications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const j = await res.json();
      if (!res.ok) {
        notify(j.error || "Erreur publication.", "error");
        setSaving(false);
        return;
      }
      notify("Communication publiée avec succès.");
      setModalOpen(false);
      setForm({
        title: "",
        content: "",
        category: "ANNONCE_INTERNE",
        targetAudience: "TOUS",
        isPinned: false,
      });
      await onRefresh();
    } catch {
      notify("Erreur réseau.", "error");
    } finally {
      setSaving(false);
    }
  }

  async function togglePin(id: number, current: boolean) {
    await apiFetch("/api/communications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, isPinned: !current }),
    });
    await onRefresh();
  }

  async function removeAnnouncement(id: number) {
    if (!window.confirm("Supprimer cette annonce ?")) return;
    await apiFetch(`/api/communications?id=${id}`, { method: "DELETE" });
    notify("Annonce supprimée.");
    await onRefresh();
  }

  const filteredGuardians = learners
    .filter((l) => !l.isArchived)
    .filter((l) => {
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return `${l.guardianName} ${l.guardianPhone} ${l.firstName} ${l.lastName} ${l.matricule}`
        .toLowerCase()
        .includes(q);
    });

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            Communication, Alertes & Parents
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Annonces internes, notifications importantes, informations aux
            apprenants, alertes de paiement et répertoire des parents/tuteurs.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setTab("ANNOUNCEMENTS")}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer ${
              tab === "ANNOUNCEMENTS"
                ? "bg-emerald-800 text-white"
                : "bg-slate-100 text-slate-700"
            }`}
          >
            <Megaphone className="w-4 h-4" />
            Annonces & Alertes ({announcements.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("GUARDIAN_CONTACTS")}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer ${
              tab === "GUARDIAN_CONTACTS"
                ? "bg-emerald-800 text-white"
                : "bg-slate-100 text-slate-700"
            }`}
          >
            <Users className="w-4 h-4" />
            Contacts Parents & Tuteurs ({filteredGuardians.length})
          </button>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Nouvelle Annonce / Alerte
          </button>
        </div>
      </div>

      {tab === "ANNOUNCEMENTS" && (
        <div className="space-y-4">
          {announcements.map((a) => {
            const badgeColor =
              a.category === "NOTIFICATION_URGENTE"
                ? "bg-rose-100 text-rose-800 border-rose-200"
                : a.category === "ALERTE_PAIEMENT"
                ? "bg-amber-100 text-amber-900 border-amber-200"
                : "bg-emerald-100 text-emerald-800 border-emerald-200";
            return (
              <div
                key={a.id}
                className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${badgeColor}`}
                    >
                      {a.category.replace(/_/g, " ")}
                    </span>
                    <span className="text-xs font-semibold text-slate-500">
                      Cible : {a.targetAudience}
                    </span>
                    {a.isPinned && (
                      <span className="text-[11px] font-bold text-amber-700">
                        ★ Épinglé
                      </span>
                    )}
                    <DemoBadge isDemo={a.isDemo} />
                  </div>
                  {canDelete && (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => togglePin(a.id, a.isPinned)}
                        className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer"
                        title="Épingler / Désépingler"
                      >
                        <Pin className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeAnnouncement(a.id)}
                        className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
                <h3 className="text-base font-bold text-slate-900">{a.title}</h3>
                <p className="text-sm text-slate-700 mt-1.5 leading-relaxed">
                  {a.content}
                </p>
                <div className="text-[11px] text-slate-400 mt-3">
                  Publié par {a.publishedBy}
                </div>
              </div>
            );
          })}
          {announcements.length === 0 && (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
              Aucune annonce enregistrée.
            </div>
          )}
        </div>
      )}

      {tab === "GUARDIAN_CONTACTS" && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Rechercher un parent, tuteur, téléphone ou apprenant..."
                className="w-full pl-10 pr-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <button
              type="button"
              onClick={() =>
                exportRowsToCsv(
                  "Contacts_Parents_Tuteurs_AL_HASHIM.csv",
                  [
                    "Matricule Apprenant",
                    "Apprenant",
                    "Formation",
                    "Parent / Tuteur",
                    "Lien",
                    "Téléphone Tuteur",
                    "Urgence",
                    "Téléphone Urgence",
                  ],
                  filteredGuardians.map((l) => [
                    l.matricule,
                    `${l.lastName} ${l.firstName}`,
                    formationMap.get(l.formationId) || "",
                    l.guardianName,
                    l.guardianRelation,
                    l.guardianPhone,
                    l.emergencyContactName,
                    l.emergencyContactPhone,
                  ])
                )
              }
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              Exporter Carnet Parents CSV
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase text-slate-600">
                  <th className="py-3 px-4">Parent / Tuteur Légal</th>
                  <th className="py-3 px-4">Téléphone Principal</th>
                  <th className="py-3 px-4">Apprenant Rattaché</th>
                  <th className="py-3 px-4">Contact d&apos;Urgence</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {filteredGuardians.map((l) => (
                  <tr key={l.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4">
                      <div className="font-bold text-xs text-slate-900">
                        {l.guardianName} ({l.guardianRelation})
                        <DemoBadge isDemo={l.isDemo} />
                      </div>
                      <div className="text-xs text-slate-500">
                        {l.guardianProfession || l.address}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <a
                        href={isStandalone ? undefined : `tel:${l.guardianPhone}`}
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-800 hover:underline"
                      >
                        <Phone className="w-3.5 h-3.5" />
                        {l.guardianPhone}
                      </a>
                    </td>
                    <td className="py-3 px-4 text-xs">
                      <div className="font-bold text-slate-800">
                        {l.lastName.toUpperCase()} {l.firstName} ({l.matricule})
                      </div>
                      <div className="text-slate-500">
                        {formationMap.get(l.formationId)}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-700">
                      {l.emergencyContactName} ({l.emergencyContactPhone})
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal Publication */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full overflow-hidden">
            <div className="px-6 py-4 bg-emerald-950 text-white flex justify-between">
              <h3 className="font-bold">Publier une Annonce ou Alerte</h3>
              <button type="button" onClick={() => setModalOpen(false)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={publish} className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Catégorie
                  </label>
                  <select
                    value={form.category}
                    onChange={(e) =>
                      setForm({ ...form, category: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                  >
                    <option value="ANNONCE_INTERNE">Annonce Interne</option>
                    <option value="NOTIFICATION_URGENTE">
                      Notification Importante
                    </option>
                    <option value="INFO_APPRENANTS">
                      Information aux Apprenants
                    </option>
                    <option value="ALERTE_PAIEMENT">Alerte de Paiement</option>
                    <option value="INFO_PARENTS">Message Parents/Tuteurs</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Destinataires
                  </label>
                  <select
                    value={form.targetAudience}
                    onChange={(e) =>
                      setForm({ ...form, targetAudience: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                  >
                    <option value="TOUS">Tout l&apos;établissement</option>
                    <option value="PERSONNEL">Direction & Personnel</option>
                    <option value="ENSEIGNANTS">Enseignants</option>
                    <option value="APPRENANTS">Apprenants</option>
                    <option value="PARENTS_TUTEURS">Parents & Tuteurs</option>
                  </select>
                </div>
              </div>
              <input
                required
                placeholder="Titre de la communication *"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
              <textarea
                required
                rows={4}
                placeholder="Contenu détaillé du message *"
                value={form.content}
                onChange={(e) => setForm({ ...form, content: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={form.isPinned}
                  onChange={(e) =>
                    setForm({ ...form, isPinned: e.target.checked })
                  }
                />
                Épingler en tête des communications importantes
              </label>
              <div className="flex justify-end gap-2 pt-2">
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
                  Publier
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
