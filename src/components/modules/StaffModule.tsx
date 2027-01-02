"use client";

import { apiFetch } from "@/lib/transport";

import React, { useState } from "react";
import {
  UserPlus,
  Edit3,
  Trash2,
  Clock,
  CheckCircle2,
  X,
  Search,
  Camera,
  IdCard,
  Printer,
} from "lucide-react";
import { BootstrapPayload, StaffMember, formatFCFA } from "@/lib/types";
import { generateCards, CardPerson } from "@/lib/cards";
import StaffSheet from "./StaffSheet";
import { firstScan, monthPay } from "@/lib/payroll";
import QrScanner from "./QrScanner";
import LeaveModal from "./LeaveModal";
import { SUBJECTS } from "@/lib/subjects";
import { ConfirmDialog, DemoBadge } from "../ui/SharedUi";

interface StaffProps {
  data: BootstrapPayload;
  onRefresh: () => Promise<void>;
  notify: (msg: string, type?: "success" | "error") => void;
}

function Checks({ title, options, value, onChange }: { title: string; options: { value: string; label: string }[]; value: string; onChange: (v: string) => void }) {
  const picked = value.split(",").map((x) => x.trim()).filter((x) => options.some((o) => o.value === x));
  return (
    <fieldset className="sm:col-span-2">
      <legend className="text-xs font-bold text-slate-700 mb-1">{title}</legend>
      <div className="flex flex-wrap gap-1.5">
        {options.map((o) => {
          const on = picked.includes(o.value);
          return (
            <button key={o.value} type="button" aria-pressed={on}
              onClick={() => onChange((on ? picked.filter((x) => x !== o.value) : [...picked, o.value]).join(", "))}
              className={`px-3 py-1.5 rounded-full border text-xs font-semibold cursor-pointer ${on ? "bg-emerald-800 text-white border-emerald-800" : "bg-white text-slate-700 border-slate-300"}`}>
              {o.label}
            </button>
          );
        })}
        {!options.length && <span className="text-xs text-slate-500">Aucune classe créée.</span>}
      </div>
    </fieldset>
  );
}

export default function StaffModule({ data, onRefresh, notify }: StaffProps) {
  const toCard = (s: StaffMember): CardPerson => ({ kind: "PERSONNEL", firstName: s.firstName, lastName: s.lastName, code: s.staffCode, line: s.specialty, photo: `/api/staff/photo?id=${s.id}` });

  async function savePhoto(id: number, file?: File) {
    if (!file) return;
    try {
      const img = await createImageBitmap(file);
      const k = Math.min(1, 600 / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = img.width * k; c.height = img.height * k;
      c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
      const res = await apiFetch("/api/staff/photo", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, photo: c.toDataURL("image/jpeg", 0.85) }) });
      notify(res.ok ? "Photo enregistrée." : "Photo refusée.", res.ok ? "success" : "error");
    } catch {
      notify("Impossible de lire cette image.", "error");
    }
  }

  const { staff, staffAttendance, formations, classGroups } = data;
  const [tab, setTab] = useState<"PROFILES" | "ATTENDANCE">("PROFILES");
  const [search, setSearch] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    id: 0,
    firstName: "",
    lastName: "",
    gender: "M",
    staffType: "ENSEIGNANT",
    phone: "",
    email: "",
    address: "Djougou",
    specialty: "",
    classIds: "",
    qualifications: "",
    hireDate: new Date().toISOString().slice(0, 10),
    salary: 125000,
    status: "ACTIF",
    notes: "",
  });

  const [attModal, setAttModal] = useState(false);
  const [attForm, setAttForm] = useState({
    staffId: staff[0]?.id || 0,
    date: new Date().toISOString().slice(0, 10),
    status: "PRESENT",
    arrivalTime: "07:30",
    activitySummary: "",
    punches: "",
  });
  const [scanning, setScanning] = useState(false);
  const start = firstScan(staffAttendance);

  const scanCard = async (code: string) => {
    const res = await apiFetch("/api/staff", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ entity: "scan", code }),
    });
    const j = await res.json();
    return j.message || j.error || "Erreur de scan.";
  };
  const [leave, setLeave] = useState(false);
  const [sheet, setSheet] = useState<StaffMember | null>(null);

  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<StaffMember | null>(null);

  const filteredStaff = staff.filter((s) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return `${s.staffCode} ${s.firstName} ${s.lastName} ${s.specialty} ${s.staffType}`
      .toLowerCase()
      .includes(q);
  });

  function openNew() {
    setForm({
      id: 0,
      firstName: "",
      lastName: "",
      gender: "M",
      staffType: "ENSEIGNANT",
      phone: "",
      email: "",
      address: "Djougou",
      specialty: "",
      classIds: "",
      qualifications: "",
      hireDate: new Date().toISOString().slice(0, 10),
      salary: 125000,
      status: "ACTIF",
      notes: "",
    });
    setModalOpen(true);
  }

  function openEdit(s: StaffMember) {
    setForm({
      id: s.id,
      firstName: s.firstName,
      lastName: s.lastName,
      gender: s.gender,
      staffType: s.staffType,
      phone: s.phone,
      email: s.email || "",
      address: s.address,
      specialty: s.specialty,
      classIds: s.classIds || "",
      qualifications: s.qualifications || "",
      hireDate: s.hireDate,
      salary: s.salary,
      status: s.status,
      notes: s.notes || "",
    });
    setModalOpen(true);
  }

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const isEdit = form.id > 0;
      const res = await apiFetch("/api/staff", {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ entity: "staff", ...form }),
      });
      const j = await res.json();
      if (!res.ok) {
        notify(j.error || "Erreur sauvegarde personnel.", "error");
        setSaving(false);
        return;
      }
      notify(isEdit ? "Profil mis à jour." : "Membre du personnel ajouté.");
      setModalOpen(false);
      await onRefresh();
    } catch {
      notify("Erreur réseau.", "error");
    } finally {
      setSaving(false);
    }
  }

  async function saveStaffAttendance(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await apiFetch("/api/staff", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ entity: "attendance", ...attForm }),
      });
      const j = await res.json();
      if (!res.ok) {
        notify(j.error || "Erreur pointage.", "error");
        setSaving(false);
        return;
      }
      notify("Présence et activité du personnel enregistrées.");
      setAttModal(false);
      await onRefresh();
    } catch {
      notify("Erreur réseau.", "error");
    } finally {
      setSaving(false);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      const res = await apiFetch(`/api/staff?id=${deleteTarget.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        notify("Suppression impossible.", "error");
        setSaving(false);
        return;
      }
      notify("Profil supprimé.");
      setDeleteTarget(null);
      await onRefresh();
    } catch {
      notify("Erreur réseau.", "error");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            Enseignants & Personnel ({staff.length})
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Profils RH, spécialités, formations enseignées, classes affectées,
            présences et historique d&apos;activités.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setTab("PROFILES")}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer ${
              tab === "PROFILES"
                ? "bg-emerald-800 text-white"
                : "bg-slate-100 text-slate-700"
            }`}
          >
            Profils & Affectations
          </button>
          <button
            type="button"
            onClick={() => setTab("ATTENDANCE")}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer ${
              tab === "ATTENDANCE"
                ? "bg-emerald-800 text-white"
                : "bg-slate-100 text-slate-700"
            }`}
          >
            Présences & Activités ({staffAttendance.length})
          </button>
          {data.user.role === "ADMIN" && (
            <button type="button" onClick={() => setScanning(true)} className="px-3.5 py-2 rounded-xl bg-emerald-800 text-white text-xs font-bold cursor-pointer">
              Scanner
            </button>
          )}
          {data.user.role === "ADMIN" && (
            <button type="button" onClick={() => setLeave(true)} className="px-3.5 py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold cursor-pointer">
              Vacances / Congés
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setAttForm({
                ...attForm,
                status: "PRESENT",
                activitySummary: "",
                punches: "",
                staffId: staff[0]?.id || 0,
              });
              setAttModal(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-600 text-white text-xs font-bold cursor-pointer"
          >
            <Clock className="w-4 h-4" />
            Pointer Présence / Activité
          </button>
          <button
            type="button"
            onClick={openNew}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-800 text-white text-xs font-bold cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            Nouveau Profil
          </button>
        </div>
      </div>

      {tab === "PROFILES" && (
        <>
          <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs">
            <div className="relative max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Rechercher un enseignant ou agent par nom, spécialité..."
                className="w-full pl-10 pr-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <button type="button" onClick={() => void generateCards(filteredStaff.map(toCard), data.settings)} className="col-span-full justify-self-end flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold cursor-pointer">
              <Printer className="w-4 h-4" /> Planche de cartes A4
            </button>
            {filteredStaff.map((s) => {
              const taughtFormations = formations.filter(
                (f) => f.leadTeacherId === s.id
              );
              const assignedClasses = classGroups.filter(
                (c) => c.teacherId === s.id || c.quranTeacherId === s.id || (s.classIds || "").split(",").map(Number).includes(c.id)
              );
              return (
                <div
                  key={s.id}
                  className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-start justify-between">
                      <div>
                        <span className="text-[11px] font-mono font-bold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                          {s.staffCode}
                        </span>
                        <span className="ml-2 text-[11px] font-bold uppercase text-amber-800">
                          {s.staffType}
                        </span>
                        <DemoBadge isDemo={s.isDemo} />
                        <h3 className="text-base font-bold text-slate-900 mt-1">
                          <button type="button" onClick={() => setSheet(s)} className="underline cursor-pointer text-left">
                            {s.firstName} {s.lastName}
                          </button>
                        </h3>
                      </div>
                      <div className="flex items-center gap-1">
                        <label title="Ajouter la photo" className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer">
                          <Camera className="w-4 h-4" />
                          <input type="file" accept="image/*" className="hidden" onChange={(e) => { void savePhoto(s.id, e.target.files?.[0]); e.target.value = ""; }} />
                        </label>
                        <button type="button" title="Carte" onClick={() => void generateCards([toCard(s)], data.settings)} className="p-1.5 rounded-lg text-emerald-700 hover:bg-emerald-50 cursor-pointer">
                          <IdCard className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(s)}
                          className="p-1.5 rounded-lg text-blue-700 hover:bg-blue-50 cursor-pointer"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(s)}
                          className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <div className="mt-3 text-xs text-slate-600 space-y-1">
                      <div>
                        <strong>Spécialité :</strong> {s.specialty}
                      </div>
                      <div>
                        <strong>Qualifications :</strong>{" "}
                        {s.qualifications || "Non renseigné"}
                      </div>
                      <div>
                        <strong>Contact :</strong> {s.phone}{" "}
                        {s.email ? `• ${s.email}` : ""}
                      </div>
                      <div>
                        <strong>Formations réf. :</strong>{" "}
                        {taughtFormations.length > 0
                          ? taughtFormations.map((f) => f.name).join(", ")
                          : "Aucune direction de filière"}
                      </div>
                      <div>
                        <strong>Classes attribuées :</strong>{" "}
                        {assignedClasses.length > 0
                          ? assignedClasses.map((c) => c.name).join(", ")
                          : "Aucune classe directe"}
                      </div>
                      {s.notes && (
                        <div className="text-slate-500 italic mt-1">
                          {s.notes}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-200 flex items-center justify-between text-xs">
                    <span className="text-slate-500">
                      Recruté le {s.hireDate} • Indemnité :{" "}
                      <strong>{formatFCFA(s.salary)}</strong>
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full font-bold ${
                        s.status === "ACTIF"
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      {s.status}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {tab === "ATTENDANCE" && data.user.role === "ADMIN" && (
        <div className="rounded-2xl border border-slate-200 bg-white divide-y divide-slate-100">
          <p className="p-3 text-xs font-bold text-slate-500">Paie du mois en cours (clique sur un nom pour la fiche)</p>
          {staff.map((s) => {
            const pay = monthPay(s.salary, staffAttendance.filter((r) => r.staffId === s.id), new Date().toISOString().slice(0, 7), start && s.hireDate > start ? s.hireDate : start);
            return (
              <button key={s.id} type="button" onClick={() => setSheet(s)} className="w-full flex flex-wrap justify-between gap-2 p-3 text-sm text-left cursor-pointer hover:bg-slate-50">
                <span className="font-bold">{s.firstName} {s.lastName}</span>
                <span>Salaire {formatFCFA(s.salary)} - Retenues {formatFCFA(pay.deduction)} - <b>Net {formatFCFA(pay.net)}</b></span>
              </button>
            );
          })}
        </div>
      )}

      {scanning && <QrScanner onCode={scanCard} onClose={() => { setScanning(false); void onRefresh(); }} />}
      {leave && <LeaveModal staff={staff} onClose={() => setLeave(false)} onDone={(m) => { setLeave(false); notify(m); void onRefresh(); }} />}
      {sheet && <StaffSheet data={data} member={sheet} onClose={() => setSheet(null)} />}

      {tab === "ATTENDANCE" && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase text-slate-600">
                  <th className="py-3 px-4">Date & Arrivée</th>
                  <th className="py-3 px-4">Membre du Personnel</th>
                  <th className="py-3 px-4">Statut</th>
                  <th className="py-3 px-4">Historique d&apos;Activité Réalisée</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {staffAttendance.map((rec) => {
                  const member = staff.find((s) => s.id === rec.staffId);
                  return (
                    <tr key={rec.id} className="hover:bg-slate-50">
                      <td className="py-3 px-4 text-xs">
                        <div className="font-bold text-slate-800">
                          {rec.date}
                          <DemoBadge isDemo={rec.isDemo} />
                        </div>
                        {rec.arrivalTime && (
                          <div className="text-slate-500">
                            Arrivée : {rec.arrivalTime}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-xs font-bold text-slate-900">
                        {member
                          ? `${member.firstName} ${member.lastName} (${member.staffCode})`
                          : `#${rec.staffId}`}
                      </td>
                      <td className="py-3 px-4">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800">
                          <CheckCircle2 className="w-3 h-3" />
                          {rec.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-700">
                        {rec.activitySummary || "Présence régulière enregistrée"}
                      </td>
                    </tr>
                  );
                })}
                {staffAttendance.length === 0 && (
                  <tr>
                    <td
                      colSpan={4}
                      className="py-8 text-center text-sm text-slate-500"
                    >
                      Aucun pointage personnel enregistré.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal création/édition Personnel */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full overflow-hidden">
            <div className="px-6 py-4 bg-emerald-950 text-white flex items-center justify-between">
              <h3 className="font-bold">
                {form.id > 0
                  ? "Modifier le Profil Personnel"
                  : "Nouveau Membre du Personnel"}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={saveProfile} className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Prénom *
                  </label>
                  <input
                    required
                    value={form.firstName}
                    onChange={(e) =>
                      setForm({ ...form, firstName: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Nom *
                  </label>
                  <input
                    required
                    value={form.lastName}
                    onChange={(e) =>
                      setForm({ ...form, lastName: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Catégorie
                  </label>
                  <select
                    value={form.staffType}
                    onChange={(e) =>
                      setForm({ ...form, staffType: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                  >
                    <option value="ENSEIGNANT">Enseignant Métier / Info</option>
                    <option value="ENCADREUR_QURAN">Encadreur Quran</option>
                    <option value="ADMINISTRATION">Administration</option>
                    <option value="INTENDANCE">Intendance / Cuisine</option>
                    <option value="SECURITE">Sécurité / Gardiennage</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Téléphone *
                  </label>
                  <input
                    required
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Email
                  </label>
                  <input
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Indemnité mensuelle (FCFA)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={form.salary}
                    onChange={(e) =>
                      setForm({ ...form, salary: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {["ENSEIGNANT", "ENCADREUR_QURAN"].includes(form.staffType) ? (
                  <>
                    <Checks title="Matières enseignées *" options={SUBJECTS.map((x) => ({ value: x.name, label: x.name }))}
                      value={form.specialty} onChange={(specialty) => setForm({ ...form, specialty })} />
                    <Checks title="Classes" options={classGroups.map((c) => ({ value: String(c.id), label: c.name }))}
                      value={form.classIds} onChange={(classIds) => setForm({ ...form, classIds })} />
                  </>
                ) : (
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Fonction *</label>
                    <input required value={form.specialty} onChange={(e) => setForm({ ...form, specialty: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
                  </div>
                )}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Adresse *
                  </label>
                  <input
                    required
                    value={form.address}
                    onChange={(e) =>
                      setForm({ ...form, address: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Diplômes / Qualifications
                  </label>
                  <input
                    value={form.qualifications}
                    onChange={(e) =>
                      setForm({ ...form, qualifications: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Statut
                  </label>
                  <select
                    value={form.status}
                    onChange={(e) =>
                      setForm({ ...form, status: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                  >
                    <option value="ACTIF">Actif</option>
                    <option value="CONGE">En congé</option>
                    <option value="INACTIF">Inactif</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Historique / Notes d&apos;activité
                </label>
                <textarea
                  rows={2}
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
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
                  Enregistrer
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Pointage Personnel */}
      {attModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full overflow-hidden">
            <div className="px-6 py-4 bg-emerald-950 text-white flex items-center justify-between">
              <h3 className="font-bold">Présence & Activité du Personnel</h3>
              <button type="button" onClick={() => setAttModal(false)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={saveStaffAttendance} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Agent / Enseignant
                </label>
                <select
                  value={attForm.staffId}
                  onChange={(e) =>
                    setAttForm({ ...attForm, staffId: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                >
                  {staff.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.firstName} {s.lastName} ({s.staffType})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Date
                  </label>
                  <input
                    type="date"
                    value={attForm.date}
                    onChange={(e) =>
                      setAttForm({ ...attForm, date: e.target.value })
                    }
                    className="w-full px-2.5 py-2 rounded-xl border border-slate-300 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Statut
                  </label>
                  <select
                    value={attForm.status}
                    onChange={(e) =>
                      setAttForm({ ...attForm, status: e.target.value })
                    }
                    className="w-full px-2.5 py-2 rounded-xl border border-slate-300 text-xs bg-white"
                  >
                    <option value="PRESENT">Présent</option>
                    <option value="RETARD">Retard</option>
                    <option value="ABSENT">Absent</option>
                    <option value="MISSION">Mission</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {attForm.status === "RETARD" ? "Retard (min)" : "Heure"}
                  </label>
                  <input
                    type={attForm.status === "RETARD" ? "number" : "time"}
                    min={1}
                    max={510}
                    required={attForm.status === "RETARD"}
                    disabled={attForm.status === "ABSENT"}
                    value={attForm.status === "RETARD" ? attForm.punches : attForm.arrivalTime}
                    onChange={(e) =>
                      setAttForm({ ...attForm, [attForm.status === "RETARD" ? "punches" : "arrivalTime"]: e.target.value })
                    }
                    className="w-full px-2.5 py-2 rounded-xl border border-slate-300 text-xs"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {attForm.status === "ABSENT" ? "Motif (vide = un jour retiré)" : "Activité réalisée ce jour"}
                </label>
                <textarea
                  rows={2}
                  value={attForm.activitySummary}
                  onChange={(e) =>
                    setAttForm({ ...attForm, activitySummary: e.target.value })
                  }
                  placeholder={attForm.status === "ABSENT" ? "Maladie, permission..." : "Cours assurés, ateliers supervisés..."}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setAttModal(false)}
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

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Supprimer ce profil du personnel"
        message={
          deleteTarget
            ? `Confirmez-vous la suppression de ${deleteTarget.firstName} ${deleteTarget.lastName} ?`
            : ""
        }
        loading={saving}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
