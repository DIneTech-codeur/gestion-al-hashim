"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  LayoutDashboard,
  Users,
  BookOpen,
  Wallet,
  Briefcase,
  CheckSquare,
  Home,
  FileCheck2,
  Wrench,
  Megaphone,
  ShieldCheck,
  Settings,
  LogOut,
  Menu,
  X,
  RefreshCw,
} from "lucide-react";
import {
  AppModule,
  canAccessModule,
  ROLE_LABELS,
} from "@/lib/permissions";
import { BootstrapPayload } from "@/lib/types";
import { AlHashimLogo } from "./ui/SharedUi";
import LoginScreen from "@/components/LoginScreen";
import { apiFetch, isStandalone, isPersistent } from "@/lib/transport";
import DashboardModule from "./modules/DashboardModule";
import LearnersModule from "./modules/LearnersModule";
import FormationsModule from "./modules/FormationsModule";
import FinancesModule from "./modules/FinancesModule";
import StaffModule from "./modules/StaffModule";
import AttendanceModule from "./modules/AttendanceModule";
import BoardingModule from "./modules/BoardingModule";
import AdministrationModule from "./modules/AdministrationModule";
import EquipmentModule from "./modules/EquipmentModule";
import CommunicationModule from "./modules/CommunicationModule";
import NotesModule from "./modules/NotesModule";
import SecurityUsersModule from "./modules/SecurityUsersModule";

const NAV_ITEMS: {
  id: AppModule;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: "DASHBOARD", label: "Accueil", icon: LayoutDashboard },
  { id: "APPRENANTS", label: "Élèves", icon: Users },
  { id: "FORMATIONS", label: "Formations & Classes", icon: BookOpen },
  { id: "FINANCES", label: "Paiements", icon: Wallet },
  { id: "PERSONNEL", label: "Enseignants & Personnel", icon: Briefcase },
  { id: "PRESENCES", label: "Présences", icon: CheckSquare },
  { id: "NOTES", label: "Notes", icon: BookOpen },
  { id: "HEBERGEMENT", label: "Hébergement & Repas", icon: Home },
  { id: "ADMINISTRATION", label: "Documents & Certificats", icon: FileCheck2 },
  { id: "EQUIPEMENTS", label: "Équipements & Ateliers", icon: Wrench },
  { id: "COMMUNICATION", label: "Communication & Parents", icon: Megaphone },
  { id: "UTILISATEURS", label: "Utilisateurs & Rôles", icon: ShieldCheck },
  { id: "PARAMETRES", label: "Paramètres & Sécurité", icon: Settings },
];

export default function AlHashimApp() {
  const [connectionError, setConnectionError] = useState("");
  const [data, setData] = useState<BootstrapPayload | null>(null);
  const [openForm, setOpenForm] = useState(false);
  const [openLearnerId, setOpenLearnerId] = useState<number | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [activeModule, setActiveModule] = useState<AppModule>("DASHBOARD");
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [toast, setToast] = useState<{
    message: string;
    type: "success" | "error";
  } | null>(null);

  const notify = useCallback(
    (message: string, type: "success" | "error" = "success") => {
      setToast({ message, type });
      setTimeout(() => {
        setToast((prev) => (prev?.message === message ? null : prev));
      }, 4500);
    },
    []
  );

  const loadBootstrap = useCallback(async () => {
    try {
      const res = await apiFetch("/api/bootstrap");
      if (res.status === 401) {
        setData(null);
        setActiveModule("DASHBOARD");
        setMobileSidebarOpen(false);
        return;
      }
      if (!res.ok) throw new Error();
      const payload: BootstrapPayload = await res.json();
      setData(payload);
      setActiveModule((current) => canAccessModule(payload.user.role, current) ? current : "DASHBOARD");
      setConnectionError("");
    } catch {
      const error = isStandalone
        ? "Impossible d’ouvrir les données de test sur cet appareil."
        : "Le serveur du centre ne répond pas. Vérifiez la connexion Internet.";
      setConnectionError(error);
      notify(error, "error");
    }
  }, [notify]);

  useEffect(() => {
    if (!isStandalone) void loadBootstrap();
  }, [loadBootstrap]);

  async function handleLogout() {
    try {
      const res = await apiFetch("/api/auth/logout", { method: "POST" });
      if (!res.ok) throw new Error();
      setData(null);
      setConnectionError("");
      setActiveModule("DASHBOARD");
      setMobileSidebarOpen(false);
      window.scrollTo(0, 0);
    } catch {
      notify("Déconnexion non confirmée. Vérifiez votre connexion et réessayez.", "error");
    }
  }

  function handleNavigate(mod: AppModule, create = false) {
    if (data && canAccessModule(data.user.role, mod)) {
      setOpenForm(create);
      setOpenLearnerId(null);
      setActiveModule(mod);
      setMobileSidebarOpen(false);
      window.scrollTo(0, 0);
    }
  }

  if (!data) {
    return <LoginScreen connectionError={connectionError} onLoginSuccess={loadBootstrap} />;
  }

  const allowedNavItems = NAV_ITEMS.filter((item) =>
    canAccessModule(data.user.role, item.id)
  );

  // Menu simple : 4 entrées, le reste dans Réglages (administrateur)
  const MAIN: AppModule[] = ["DASHBOARD", "APPRENANTS", "FINANCES", "PRESENCES", "NOTES"];
  // Rubriques masquées (le code reste, on pourra les réactiver)
  const HIDDEN: AppModule[] = ["HEBERGEMENT", "ADMINISTRATION", "EQUIPEMENTS", "COMMUNICATION"];
  const mainItems = allowedNavItems.filter((i) => MAIN.includes(i.id));
  const settingsItems = data.user.role === "ADMIN" ? allowedNavItems.filter((i) => !MAIN.includes(i.id) && !HIDDEN.includes(i.id)) : [];
  const settingsOpen = showSettings || settingsItems.some((i) => i.id === activeModule);
  const visibleItems = settingsOpen ? [...mainItems, ...settingsItems] : mainItems;

  const currentNavLabel =
    NAV_ITEMS.find((n) => n.id === activeModule)?.label || "Accueil";

  return (
    <div className="min-h-screen bg-slate-100 flex text-slate-900">
      {/* Notification flottante */}
      {toast && (
        <div
          className={`fixed bottom-24 lg:bottom-12 right-4 z-[80] max-w-[min(28rem,92vw)] px-4 py-3 rounded-2xl shadow-2xl border text-xs font-bold flex items-center gap-3 ${
            toast.type === "error"
              ? "bg-rose-900 text-white border-rose-700"
              : "bg-emerald-950 text-amber-200 border-emerald-700"
          }`}
        >
          <span>{toast.message}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="opacity-70 hover:opacity-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Overlay mobile */}
      {mobileSidebarOpen && (
        <div
          onClick={() => setMobileSidebarOpen(false)}
          className="fixed inset-0 z-30 bg-slate-950/60 lg:hidden"
        />
      )}

      {/* Barre latérale de navigation */}
      <aside
        className={`fixed lg:sticky top-0 h-dvh left-0 z-40 w-72 shrink-0 bg-emerald-950 text-white flex flex-col justify-between transition-transform duration-200 ${
          mobileSidebarOpen
            ? "translate-x-0"
            : "-translate-x-full lg:translate-x-0"
        }`}
      >
        <div>
          <div className="p-5 border-b border-emerald-800/70 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <AlHashimLogo size={42} />
              <div>
                <div className="text-sm font-extrabold tracking-tight text-white">
                  AL-HASHIM
                </div>
                <div className="text-[10px] font-bold uppercase tracking-widest text-amber-400">
                  MANAGEMENT • DJOUGOU
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(false)}
              aria-label="Fermer le menu" className="lg:hidden p-1.5 rounded-lg hover:bg-emerald-900"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <nav className="p-3 space-y-1 overflow-y-auto max-h-[calc(100dvh-210px)]">
            {visibleItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeModule === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavigate(item.id)}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                    isActive
                      ? "bg-[#f4d18f] text-slate-950 font-extrabold shadow"
                      : "text-emerald-100/85 hover:bg-emerald-900/80 hover:text-white"
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      isActive ? "text-slate-950" : "text-amber-400/90"
                    }`}
                  />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
            {settingsItems.length > 0 && (
              <button
                type="button"
                aria-expanded={settingsOpen}
                onClick={() => setShowSettings((v) => !v)}
                className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-emerald-100/85 hover:bg-emerald-900/80 cursor-pointer"
              >
                <Settings className="w-4 h-4 shrink-0 text-amber-400/90" />
                <span>{settingsOpen ? "Masquer les réglages" : "Réglages"}</span>
              </button>
            )}
          </nav>
        </div>

        {/* Pied de menu utilisateur */}
        <div className="p-4 border-t border-emerald-800/70 bg-emerald-950/90">
          <div className="mb-3">
            <div className="text-xs font-bold text-white truncate">
              {data.user.fullName}
            </div>
            <div className="text-[11px] text-amber-300 font-semibold">
              {ROLE_LABELS[data.user.role]}
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-emerald-900 hover:bg-rose-800 text-xs font-bold text-white transition cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            {isStandalone ? "Changer de profil" : "Déconnexion sécurisée"}
          </button>
        </div>
      </aside>

      {/* Contenu principal */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Barre supérieure */}
        <header className="sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-slate-200 px-4 sm:px-6 py-3.5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label="Ouvrir le menu" onClick={() => setMobileSidebarOpen(true)}
              className="lg:hidden p-2 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-100"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div>
              <h1 className="text-sm sm:text-lg font-extrabold text-slate-900 leading-snug">
                {currentNavLabel}
              </h1>
              <p className="text-[11px] text-slate-500 hidden sm:block">
                {data.settings.centerName} - {data.settings.city},{" "}
                {data.settings.country}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {isStandalone && <button type="button" onClick={handleLogout} className="text-xs text-emerald-900 font-bold hover:underline">Changer de profil</button>}
            <span className="hidden md:inline-flex items-center px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-900 border border-emerald-200">
              {ROLE_LABELS[data.user.role]}
            </span>
            <button
              type="button"
              onClick={loadBootstrap}
              title="Actualiser les données" aria-label="Actualiser"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Actualiser</span>
            </button>
          </div>
        </header>

        {isStandalone && <div className="px-4 sm:px-6 py-2 text-xs bg-amber-50 text-amber-950 border-b border-amber-200">
          <strong>Démonstration</strong> · Données fictives uniquement. {isPersistent() ? "Essais conservés dans ce navigateur." : "Stockage indisponible : essais conservés jusqu’à la fermeture de cette page."}
        </div>}
        {/* Zone de module actif */}
        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto pb-32 lg:pb-16">
          {activeModule === "DASHBOARD" && (
            <DashboardModule
              data={data}
              onNavigate={handleNavigate}
              onOpenLearner={(id) => {
                handleNavigate("APPRENANTS");
                setOpenLearnerId(id);
              }}
            />
          )}
          {activeModule === "APPRENANTS" && (
            <LearnersModule
              openOnMount={openForm}
              openLearnerId={openLearnerId}
              data={data}
              onRefresh={loadBootstrap}
              notify={notify}
            />
          )}
          {activeModule === "FORMATIONS" && (
            <FormationsModule
              data={data}
              onRefresh={loadBootstrap}
              notify={notify}
            />
          )}
          {activeModule === "FINANCES" && (
            <FinancesModule
              openOnMount={openForm}
              data={data}
              onRefresh={loadBootstrap}
              notify={notify}
            />
          )}
          {activeModule === "NOTES" && <NotesModule data={data} notify={notify} />}
          {activeModule === "PERSONNEL" && (
            <StaffModule
              data={data}
              onRefresh={loadBootstrap}
              notify={notify}
            />
          )}
          {activeModule === "PRESENCES" && (
            <AttendanceModule
              data={data}
              onRefresh={loadBootstrap}
              notify={notify}
            />
          )}
          {activeModule === "HEBERGEMENT" && (
            <BoardingModule
              data={data}
              onRefresh={loadBootstrap}
              notify={notify}
            />
          )}
          {activeModule === "ADMINISTRATION" && (
            <AdministrationModule
              data={data}
              onRefresh={loadBootstrap}
              notify={notify}
            />
          )}
          {activeModule === "EQUIPEMENTS" && (
            <EquipmentModule
              data={data}
              onRefresh={loadBootstrap}
              notify={notify}
            />
          )}
          {activeModule === "COMMUNICATION" && (
            <CommunicationModule
              data={data}
              onRefresh={loadBootstrap}
              notify={notify}
            />
          )}
          {activeModule === "UTILISATEURS" && (
            <SecurityUsersModule
              key="users-view"
              data={data}
              initialTab="USERS"
              onRefresh={loadBootstrap}
              notify={notify}
            />
          )}
          {activeModule === "PARAMETRES" && (
            <SecurityUsersModule
              key="settings-view"
              data={data}
              initialTab="BACKUP"
              onRefresh={loadBootstrap}
              notify={notify}
            />
          )}
        </main>
      </div>

      {/* Barre du bas (téléphone) */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-20 flex bg-white border-t border-slate-200 pb-[env(safe-area-inset-bottom)]">
        {mainItems.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => handleNavigate(id)}
            aria-current={activeModule === id ? "page" : undefined}
            className={`flex-1 flex flex-col items-center gap-1 py-2.5 text-[11px] font-bold ${
              activeModule === id ? "text-emerald-950" : "text-slate-400"
            }`}
          >
            <Icon className="w-5 h-5" />
            {label}
          </button>
        ))}
        {settingsItems.length > 0 && (
          <button
            type="button"
            onClick={() => {
              setShowSettings(true);
              setMobileSidebarOpen(true);
            }}
            className={`flex-1 flex flex-col items-center gap-1 py-2.5 text-[11px] font-bold ${
              settingsItems.some((i) => i.id === activeModule) ? "text-emerald-950" : "text-slate-400"
            }`}
          >
            <Settings className="w-5 h-5" />
            Réglages
          </button>
        )}
      </nav>
    </div>
  );
}
