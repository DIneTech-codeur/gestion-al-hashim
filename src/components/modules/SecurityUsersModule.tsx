"use client";

import { apiFetch, isStandalone } from "@/lib/transport";
import { ChangePassword, InitialPassword } from "@/components/ui/AccountPassword";

import React, { useState } from "react";
import {
  ShieldCheck,
  UserPlus,
  Database,
  History,
  KeyRound,
  Building2,
  Trash2,
  RefreshCw,
  X,
} from "lucide-react";
import { BootstrapPayload } from "@/lib/types";
import { ROLE_DESCRIPTIONS, ROLE_LABELS, UserRole } from "@/lib/permissions";
import { ConfirmDialog } from "../ui/SharedUi";

interface SecurityProps {
  data: BootstrapPayload;
  initialTab?: "USERS" | "SETTINGS" | "AUDIT" | "LOGINS" | "BACKUP";
  onRefresh: () => Promise<void>;
  notify: (msg: string, type?: "success" | "error") => void;
}

export default function SecurityUsersModule({
  data,
  initialTab = "USERS",
  onRefresh,
  notify,
}: SecurityProps) {
  const { users, staff, settings, auditLogs, loginLogs } = data;
  const [tab, setTab] = useState<
    "USERS" | "SETTINGS" | "AUDIT" | "LOGINS" | "BACKUP"
  >(initialTab);

  const [userModal, setUserModal] = useState(false);
  const [userForm, setUserForm] = useState({
    username: "",
    email: "",
    fullName: "",
    phone: "",
    password: "",
    role: "SECRETARIAT" as UserRole,
    staffId: 0,
  });

  const [centerForm, setCenterForm] = useState({
    centerName: settings.centerName,
    shortName: settings.shortName,
    city: settings.city,
    country: settings.country,
    address: settings.address,
    phone: settings.phone,
    email: settings.email,
    academicYear: settings.academicYear,
    directorName: settings.directorName,
  });

  const [confirmPurgeOpen, setConfirmPurgeOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  async function createUser(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await apiFetch("/api/admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "CREATE_USER",
          ...userForm,
          staffId: userForm.staffId || null,
        }),
      });
      const j = await res.json();
      if (!res.ok) {
        notify(j.error || "Création refusée.", "error");
        setSaving(false);
        return;
      }
      notify(`Compte utilisateur ${j.user.username} créé.`);
      setUserModal(false);
      setUserForm({ username: "", email: "", fullName: "", phone: "", password: "", role: "SECRETARIAT", staffId: 0 });
      await onRefresh();
    } catch {
      notify("Erreur réseau.", "error");
    } finally {
      setSaving(false);
    }
  }

  async function toggleUserActive(id: number, current: boolean) {
    const res = await apiFetch("/api/admin", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ entity: "user", id, isActive: !current }),
    });
    const j = await res.json();
    if (!res.ok) {
      notify(j.error || "Erreur modification statut.", "error");
      return;
    }
    notify("Statut du compte mis à jour.");
    await onRefresh();
  }

  async function saveCenterSettings(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await apiFetch("/api/admin", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ entity: "settings", ...centerForm }),
      });
      if (res.ok) {
        notify("Paramètres généraux de l'établissement enregistrés.");
        await onRefresh();
      }
    } finally {
      setSaving(false);
    }
  }

  async function downloadFullBackup() {
    try {
      const res = await apiFetch("/api/admin");
      if (!res.ok) {
        notify("Impossible de générer la sauvegarde.", "error");
        return;
      }
      const backupJson = await res.json();
      const blob = new Blob([JSON.stringify(backupJson, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `Sauvegarde_Integrale_AL_HASHIM_${new Date()
        .toISOString()
        .slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      notify("Sauvegarde intégrale JSON téléchargée avec succès.");
      await onRefresh();
    } catch {
      notify("Erreur lors de l'exportation.", "error");
    }
  }

  async function executePurgeDemo() {
    setSaving(true);
    try {
      const res = await apiFetch("/api/admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "PURGE_DEMO" }),
      });
      if (res.ok) {
        notify(
          "Les exemples ont été retirés."
        );
        setConfirmPurgeOpen(false);
        await onRefresh();
      } else { notify("Impossible de retirer ces exemples. Vérifiez les données liées.", "error"); }
    } finally {
      setSaving(false);
    }
  }

  async function restoreDemo() {
    if (!window.confirm("Remplacer les exemples et leurs modifications par le jeu d’essai initial ?")) return;
    setSaving(true);
    try {
      const res = await apiFetch("/api/admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "RESTORE_DEMO" }),
      });
      if (res.ok) {
        notify("Jeu d’essai rechargé.");
        await onRefresh();
      } else { notify("Impossible de recharger les exemples. Vérifiez les données liées.", "error"); }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            Administration, Rôles & Sécurité du Système
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Gestion des comptes utilisateurs, paramètres généraux, journaux de
            connexion, audit des opérations sensibles et sauvegardes.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {[
            { id: "USERS", label: "Comptes & Rôles", icon: ShieldCheck },
            { id: "SETTINGS", label: "Paramètres Centre", icon: Building2 },
            { id: "AUDIT", label: "Opérations Sensibles", icon: History },
            { id: "LOGINS", label: "Journal Connexions", icon: KeyRound },
            { id: "BACKUP", label: "Sauvegardes & Démo", icon: Database },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id as typeof tab)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                  tab === item.id
                    ? "bg-emerald-800 text-white"
                    : "bg-slate-100 text-slate-700"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* 1. GESTION DES COMPTES & RÔLES */}
      {tab === "USERS" && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setUserModal(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-800 text-white text-xs font-bold shadow cursor-pointer"
            >
              <UserPlus className="w-4 h-4" />
              Créer un Compte Utilisateur
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {users.map((u) => (
              <div
                key={u.id}
                className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-900 text-xs font-bold">
                      {ROLE_LABELS[u.role] || u.role}
                    </span>
                    <span
                      className={`text-xs font-bold ${
                        u.isActive ? "text-emerald-700" : "text-rose-600"
                      }`}
                    >
                      {u.isActive ? "● Compte Actif" : "○ Suspendu"}
                    </span>
                  </div>
                  <h3 className="text-base font-bold text-slate-900 mt-2">
                    {u.fullName}
                  </h3>
                  <div className="text-xs text-slate-500 font-mono">
                    Identifiant : {u.username} • {u.email}
                  </div>
                  <p className="text-xs text-slate-600 mt-2">
                    {ROLE_DESCRIPTIONS[u.role]}
                  </p>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-200 flex items-center justify-between">
                  <span className="text-[11px] text-slate-400">
                    Dernière connexion :{" "}
                    {u.lastLoginAt
                      ? new Date(u.lastLoginAt).toLocaleString("fr-FR")
                      : "Jamais"}
                  </span>
                  <div className="flex gap-2">
                    <ChangePassword id={u.id} username={u.username} notify={notify} onRefresh={onRefresh}/>
                    {u.id !== data.user.id && (
                      <button
                        type="button"
                        onClick={() => toggleUserActive(u.id, u.isActive)}
                        className="px-2.5 py-1 rounded-lg bg-amber-50 text-amber-900 border border-amber-200 text-xs font-bold cursor-pointer"
                      >
                        {u.isActive ? "Suspendre" : "Activer"}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 2. PARAMÈTRES GÉNÉRAUX */}
      {tab === "SETTINGS" && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs max-w-3xl">
          <h3 className="text-base font-bold text-slate-900 mb-4">
            Identité & Paramètres Généraux de l&apos;Établissement
          </h3>
          <form onSubmit={saveCenterSettings} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Dénomination officielle du centre
                </label>
                <input
                  required
                  value={centerForm.centerName}
                  onChange={(e) =>
                    setCenterForm({ ...centerForm, centerName: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Nom du Directeur Général
                </label>
                <input
                  required
                  value={centerForm.directorName}
                  onChange={(e) =>
                    setCenterForm({
                      ...centerForm,
                      directorName: e.target.value,
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Année académique en cours
                </label>
                <input
                  required
                  value={centerForm.academicYear}
                  onChange={(e) =>
                    setCenterForm({
                      ...centerForm,
                      academicYear: e.target.value,
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Ville & Pays
                </label>
                <input
                  required
                  value={centerForm.city}
                  onChange={(e) =>
                    setCenterForm({ ...centerForm, city: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Téléphone officiel
                </label>
                <input
                  required
                  value={centerForm.phone}
                  onChange={(e) =>
                    setCenterForm({ ...centerForm, phone: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Adresse physique complète
                </label>
                <input
                  required
                  value={centerForm.address}
                  onChange={(e) =>
                    setCenterForm({ ...centerForm, address: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 rounded-xl bg-emerald-800 text-white text-xs font-bold cursor-pointer"
            >
              Enregistrer les paramètres
            </button>
          </form>
        </div>
      )}

      {/* 3. HISTORIQUE DES OPÉRATIONS SENSIBLES */}
      {tab === "AUDIT" && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="p-4 border-b border-slate-200">
            <h3 className="text-sm font-bold text-slate-900">
              Journal d&apos;Audit des Opérations Sensibles ({auditLogs.length})
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase text-slate-600">
                  <th className="py-3 px-4">Horodatage</th>
                  <th className="py-3 px-4">Utilisateur & Rôle</th>
                  <th className="py-3 px-4">Module & Action</th>
                  <th className="py-3 px-4">Détails</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-xs">
                {auditLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50">
                    <td className="py-2.5 px-4 text-slate-500">
                      {new Date(log.createdAt).toLocaleString("fr-FR")}
                    </td>
                    <td className="py-2.5 px-4 font-bold text-slate-800">
                      {log.userName} ({log.userRole})
                    </td>
                    <td className="py-2.5 px-4">
                      <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 font-bold">
                        {log.module} : {log.action}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-slate-700">{log.details}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 4. JOURNAL DES CONNEXIONS */}
      {tab === "LOGINS" && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="p-4 border-b border-slate-200">
            <h3 className="text-sm font-bold text-slate-900">
              Journal de Sécurité des Connexions ({loginLogs.length})
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase text-slate-600">
                  <th className="py-3 px-4">Date & Heure</th>
                  <th className="py-3 px-4">Identifiant</th>
                  <th className="py-3 px-4">Résultat</th>
                  <th className="py-3 px-4">Adresse IP & Détail</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-xs">
                {loginLogs.map((l) => (
                  <tr key={l.id}>
                    <td className="py-2.5 px-4 text-slate-500">
                      {new Date(l.createdAt).toLocaleString("fr-FR")}
                    </td>
                    <td className="py-2.5 px-4 font-mono font-bold">
                      {l.usernameAttempt} {l.role ? `(${l.role})` : ""}
                    </td>
                    <td className="py-2.5 px-4">
                      <span
                        className={`px-2 py-0.5 rounded-full font-bold ${
                          l.success
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-rose-100 text-rose-800"
                        }`}
                      >
                        {l.success ? "Succès" : "Échec"}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-slate-600">
                      {l.ipAddress} — {l.reason}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 5. SAUVEGARDES & GESTION DES DONNÉES DE DÉMONSTRATION */}
      {tab === "BACKUP" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Database className="w-5 h-5 text-emerald-700" />
              Sauvegarde & Exportation Intégrale
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Téléchargez à tout moment une archive complète JSON structurée
              contenant l&apos;ensemble des tables relationnelles (apprenants,
              paiements, présences, hébergement, inventaire, documents et
              journaux d&apos;audit) pour conservation externe sécurisée.
            </p>
            <button
              type="button"
              onClick={downloadFullBackup}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-bold shadow cursor-pointer"
            >
              <Database className="w-4 h-4" />
              Télécharger la Sauvegarde Complète (.JSON)
            </button>
          </div>

          <div className="bg-white rounded-2xl border border-amber-200 p-6 shadow-xs space-y-4">
            <h3 className="text-base font-bold text-slate-900">
              Gestion des Données de Démonstration [DÉMO]
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              {isStandalone ? "Les exemples fournis portent la mention DÉMO. Vos propres essais restent fictifs et ne seront jamais envoyés au centre. L’export ne concerne que ce navigateur." : "Seuls les enregistrements d’exemple portant la mention DÉMO seront retirés. Conservez une sauvegarde avant de poursuivre."}
            </p>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => setConfirmPurgeOpen(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                Purger toutes les données [DÉMO]
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={restoreDemo}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
                Recharger le jeu [DÉMO]
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Nouveau Compte Utilisateur */}
      {userModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full overflow-hidden">
            <div className="px-6 py-4 bg-emerald-950 text-white flex justify-between">
              <h3 className="font-bold">Créer un Compte Utilisateur</h3>
              <button type="button" onClick={() => { setUserForm(prev => ({...prev, password: ""})); setUserModal(false); }}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={createUser} className="p-6 space-y-3.5">
              <input
                required
                placeholder="Nom et Prénoms *"
                value={userForm.fullName}
                onChange={(e) =>
                  setUserForm({ ...userForm, fullName: e.target.value })
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  required
                  placeholder="Identifiant *"
                  value={userForm.username}
                  onChange={(e) =>
                    setUserForm({ ...userForm, username: e.target.value })
                  }
                  className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
                <input
                  type="email"
                  required
                  placeholder="Email *"
                  value={userForm.email}
                  onChange={(e) =>
                    setUserForm({ ...userForm, email: e.target.value })
                  }
                  className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <InitialPassword value={userForm.password} onChange={password => setUserForm({ ...userForm, password })}/>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Niveau d&apos;accès (Rôle) *
                </label>
                <select
                  value={userForm.role}
                  onChange={(e) =>
                    setUserForm({
                      ...userForm,
                      role: e.target.value as UserRole,
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                >
                  <option value="ADMIN">Administrateur Principal</option>
                  <option value="SECRETARIAT">Secrétariat</option>
                  <option value="COMPTABLE">Comptable</option>
                  <option value="ENSEIGNANT">Enseignant</option>
                </select>
              </div>
              {userForm.role === "ENSEIGNANT" && (
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Rattacher à une fiche enseignant
                  </label>
                  <select
                    value={userForm.staffId}
                    onChange={(e) =>
                      setUserForm({
                        ...userForm,
                        staffId: Number(e.target.value),
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                  >
                    <option value={0}>Aucune classe attribuée</option>
                    {staff.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.firstName} {s.lastName}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => { setUserForm(prev => ({...prev, password: ""})); setUserModal(false); }}
                  className="px-4 py-2 rounded-xl bg-slate-100 text-xs font-semibold"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-xl bg-emerald-800 text-white text-xs font-bold cursor-pointer"
                >
                  Créer le compte
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={confirmPurgeOpen}
        title="Purger toutes les données de démonstration [DÉMO]"
        message="Les exemples et leurs modifications seront supprimés. Exportez une sauvegarde au préalable. Confirmez-vous cette opération ?"
        confirmLabel="Oui, purger les données [DÉMO]"
        loading={saving}
        onConfirm={executePurgeDemo}
        onCancel={() => setConfirmPurgeOpen(false)}
      />
    </div>
  );
}
