export type UserRole = "ADMIN" | "SECRETARIAT" | "COMPTABLE" | "ENSEIGNANT";

export type AppModule =
  | "DASHBOARD"
  | "APPRENANTS"
  | "FORMATIONS"
  | "FINANCES"
  | "PERSONNEL"
  | "PRESENCES"
  | "HEBERGEMENT"
  | "ADMINISTRATION"
  | "EQUIPEMENTS"
  | "COMMUNICATION"
  | "UTILISATEURS"
  | "PARAMETRES"
  | "NOTES";

export const ROLE_LABELS: Record<UserRole, string> = {
  ADMIN: "Administrateur Principal",
  SECRETARIAT: "Secrétariat",
  COMPTABLE: "Comptable",
  ENSEIGNANT: "Enseignant",
};

export const ROLE_DESCRIPTIONS: Record<UserRole, string> = {
  ADMIN:
    "Accès total : comptes, paramètres tarifaires, remises direction, finances, pédagogie et sécurité.",
  SECRETARIAT:
    "Inscriptions, dossiers des apprenants, hébergement, présences et documents administratifs.",
  COMPTABLE:
    "Paiements, reçus PDF, suivi des impayés, recettes, dépenses et rapports financiers.",
  ENSEIGNANT:
    "Classes attribuées, appel quotidien des présences, suivi pédagogique et évaluations.",
};

export const MODULE_PERMISSIONS: Record<AppModule, UserRole[]> = {
  DASHBOARD: ["ADMIN", "SECRETARIAT", "COMPTABLE", "ENSEIGNANT"],
  APPRENANTS: ["ADMIN", "SECRETARIAT", "COMPTABLE", "ENSEIGNANT"],
  FORMATIONS: ["ADMIN", "SECRETARIAT", "ENSEIGNANT"],
  FINANCES: ["ADMIN", "COMPTABLE"],
  PERSONNEL: ["ADMIN"],
  PRESENCES: ["ADMIN", "SECRETARIAT", "ENSEIGNANT"],
  HEBERGEMENT: ["ADMIN", "SECRETARIAT"],
  ADMINISTRATION: ["ADMIN", "SECRETARIAT"],
  EQUIPEMENTS: ["ADMIN", "SECRETARIAT", "ENSEIGNANT"],
  COMMUNICATION: ["ADMIN", "SECRETARIAT", "COMPTABLE", "ENSEIGNANT"],
  UTILISATEURS: ["ADMIN"],
  PARAMETRES: ["ADMIN"],
  NOTES: ["ADMIN", "SECRETARIAT", "ENSEIGNANT"],
};

export function canAccessModule(role: UserRole, module: AppModule): boolean {
  return MODULE_PERMISSIONS[module]?.includes(role) ?? false;
}

export const ACTION_PERMISSIONS = {
  // Apprenants
  createOrEditLearner: (role: UserRole) =>
    role === "ADMIN" || role === "SECRETARIAT",
  archiveOrDeleteLearner: (role: UserRole) =>
    role === "ADMIN" || role === "SECRETARIAT",
  grantLearnerDiscount: (role: UserRole) => role === "ADMIN",

  // Formations, classes, évaluations
  manageFormationsAndClasses: (role: UserRole) =>
    role === "ADMIN" || role === "SECRETARIAT",
  updateCourseProgress: (role: UserRole) =>
    role === "ADMIN" || role === "ENSEIGNANT",
  manageEvaluations: (role: UserRole) =>
    role === "ADMIN" || role === "ENSEIGNANT",

  // Finances
  recordPaymentsAndTransactions: (role: UserRole) =>
    role === "ADMIN" || role === "COMPTABLE",
  updateTariffs: (role: UserRole) => role === "ADMIN",

  // Personnel
  manageStaff: (role: UserRole) => role === "ADMIN",

  // Présences
  recordAttendance: (role: UserRole) =>
    role === "ADMIN" || role === "SECRETARIAT" || role === "ENSEIGNANT",

  // Hébergement
  manageBoarding: (role: UserRole) =>
    role === "ADMIN" || role === "SECRETARIAT",

  // Administration
  issueOfficialDocuments: (role: UserRole) =>
    role === "ADMIN" || role === "SECRETARIAT",

  // Équipements
  manageEquipmentInventory: (role: UserRole) =>
    role === "ADMIN" || role === "SECRETARIAT",
  reportEquipmentIncident: (role: UserRole) =>
    role === "ADMIN" || role === "SECRETARIAT" || role === "ENSEIGNANT",

  // Communication
  publishAnnouncements: (role: UserRole) =>
    role === "ADMIN" ||
    role === "SECRETARIAT" ||
    role === "COMPTABLE" ||
    role === "ENSEIGNANT",

  // Administration système & sécurité
  manageUsersAndSettings: (role: UserRole) => role === "ADMIN",
};
