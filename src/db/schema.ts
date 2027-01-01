import { pgTable, serial, text, integer, boolean, timestamp, doublePrecision, real, unique } from "drizzle-orm/pg-core";

// ==========================================
// 1. PARAMÈTRES GÉNÉRAUX & TARIFAIRES
// ==========================================
export const centerSettings = pgTable("center_settings", {
  id: serial("id").primaryKey(),
  centerName: text("center_name")
    .notNull()
    .default("Atelier d'Apprentissage du Quran et des Métiers AL-HASHIM"),
  shortName: text("short_name").notNull().default("AL-HASHIM"),
  city: text("city").notNull().default("Djougou"),
  country: text("country").notNull().default("Bénin"),
  address: text("address").notNull().default("Djougou, Bénin"),
  phone: text("phone").notNull().default(""),
  email: text("email").notNull().default(""),
  academicYear: text("academic_year").notNull().default("2025-2026"),
  directorName: text("director_name").notNull().default(""),
  currency: text("currency").notNull().default("FCFA"),
  // Paramètres tarifaires initiaux exigés (modifiables par l'administrateur)
  registrationFee: integer("registration_fee").notNull().default(10000),
  reinscriptionFee: integer("reinscription_fee").notNull().default(5000),
  annualTuitionFee: integer("annual_tuition_fee").notNull().default(350000),
  tranche1Amount: integer("tranche1_amount").notNull().default(120000),
  tranche2Amount: integer("tranche2_amount").notNull().default(120000),
  tranche3Amount: integer("tranche3_amount").notNull().default(110000),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// ==========================================
// 2. ENSEIGNANTS ET PERSONNEL
// ==========================================
export const staff = pgTable("staff", {
  photoDataUrl: text("photo_data_url"),
  id: serial("id").primaryKey(),
  staffCode: text("staff_code").notNull().unique(),
  firstName: text("first_name").notNull(),
  lastName: text("last_name").notNull(),
  gender: text("gender").notNull().default("M"),
  staffType: text("staff_type").notNull().default("ENSEIGNANT"), // ENSEIGNANT | ENCADREUR_QURAN | ADMINISTRATION | INTENDANCE | SECURITE
  phone: text("phone").notNull(),
  email: text("email"),
  address: text("address").notNull(),
  specialty: text("specialty").notNull(),
  qualifications: text("qualifications"),
  hireDate: text("hire_date").notNull(),
  salary: integer("salary").notNull().default(0),
  status: text("status").notNull().default("ACTIF"), // ACTIF | CONGE | INACTIF
  notes: text("notes"),
  isDemo: boolean("is_demo").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const staffAttendance = pgTable("staff_attendance", {
  id: serial("id").primaryKey(),
  staffId: integer("staff_id")
    .notNull()
    .references(() => staff.id, { onDelete: "cascade" }),
  date: text("date").notNull(),
  status: text("status").notNull().default("PRESENT"), // PRESENT | ABSENT | RETARD | MISSION | CONGE
  arrivalTime: text("arrival_time"),
  activitySummary: text("activity_summary"),
  recordedBy: text("recorded_by"),
  isDemo: boolean("is_demo").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// ==========================================
// 3. UTILISATEURS, SESSIONS & JOURNAUX DE SÉCURITÉ
// ==========================================
export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  username: text("username").notNull().unique(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  pinHash: text("pin_hash").unique(),
  fullName: text("full_name").notNull(),
  phone: text("phone"),
  role: text("role").notNull().default("SECRETARIAT"), // ADMIN | SECRETARIAT | COMPTABLE | ENSEIGNANT
  staffId: integer("staff_id").references(() => staff.id, {
    onDelete: "set null",
  }),
  isActive: boolean("is_active").notNull().default(true),
  isDemo: boolean("is_demo").notNull().default(false),
  lastLoginAt: timestamp("last_login_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const sessions = pgTable("sessions", {
  id: text("id").primaryKey(),
  userId: integer("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at").notNull(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const loginLogs = pgTable("login_logs", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id, {
    onDelete: "set null",
  }),
  usernameAttempt: text("username_attempt").notNull(),
  role: text("role"),
  success: boolean("success").notNull(),
  reason: text("reason"),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const auditLogs = pgTable("audit_logs", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id, {
    onDelete: "set null",
  }),
  userName: text("user_name").notNull(),
  userRole: text("user_role").notNull(),
  action: text("action").notNull(),
  module: text("module").notNull(),
  entityId: text("entity_id"),
  details: text("details").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// ==========================================
// 4. FORMATIONS, CLASSES & PROGRAMMES
// ==========================================
export const formations = pgTable("formations", {
  subjects: text("subjects").notNull().default(""),
  id: serial("id").primaryKey(),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  description: text("description").notNull(),
  quranProgram: text("quran_program")
    .notNull()
    .default("Lecture coranique, Tajwid pratique et mémorisation (Hifz)"),
  durationMonths: integer("duration_months").notNull().default(12),
  annualFee: integer("annual_fee").notNull().default(350000),
  leadTeacherId: integer("lead_teacher_id").references(() => staff.id, {
    onDelete: "set null",
  }),
  capacity: integer("capacity").notNull().default(30),
  syllabus: text("syllabus").notNull(),
  progressPercent: integer("progress_percent").notNull().default(0),
  isActive: boolean("is_active").notNull().default(true),
  isDemo: boolean("is_demo").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const classGroups = pgTable("class_groups", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  formationId: integer("formation_id")
    .notNull()
    .references(() => formations.id, { onDelete: "cascade" }),
  teacherId: integer("teacher_id").references(() => staff.id, {
    onDelete: "set null",
  }),
  quranTeacherId: integer("quran_teacher_id").references(() => staff.id, {
    onDelete: "set null",
  }),
  room: text("room").notNull(),
  schedule: text("schedule").notNull(),
  academicYear: text("academic_year").notNull().default("2025-2026"),
  maxStudents: integer("max_students").notNull().default(25),
  progressNote: text("progress_note"),
  progressPercent: integer("progress_percent").notNull().default(0),
  isDemo: boolean("is_demo").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// ==========================================
// 5. APPRENANTS & ÉVALUATIONS
// ==========================================
export const learners = pgTable("learners", {
  subjects: text("subjects").notNull().default(""),
  id: serial("id").primaryKey(),
  matricule: text("matricule").notNull().unique(),
  firstName: text("first_name").notNull(),
  lastName: text("last_name").notNull(),
  gender: text("gender").notNull().default("M"),
  birthDate: text("birth_date").notNull(),
  birthPlace: text("birth_place").notNull(),
  nationality: text("nationality").notNull().default("Béninoise"),
  photoDataUrl: text("photo_data_url"),
  address: text("address").notNull(),
  phone: text("phone"),
  guardianName: text("guardian_name").notNull(),
  guardianRelation: text("guardian_relation").notNull().default("Père"),
  guardianPhone: text("guardian_phone").notNull(),
  guardianProfession: text("guardian_profession"),
  guardianAddress: text("guardian_address"),
  emergencyContactName: text("emergency_contact_name").notNull(),
  emergencyContactPhone: text("emergency_contact_phone").notNull(),
  formationId: integer("formation_id")
    .notNull()
    .references(() => formations.id, { onDelete: "restrict" }),
  classGroupId: integer("class_group_id").references(() => classGroups.id, {
    onDelete: "set null",
  }),
  enrollmentDate: text("enrollment_date").notNull(),
  academicYear: text("academic_year").notNull().default("2025-2026"),
  isReinscription: boolean("is_reinscription").notNull().default(false),
  status: text("status").notNull().default("ACTIF"), // ACTIF | SUSPENDU | DIPLOME | ABANDONNE
  previousSchooling: text("previous_schooling"),
  quranLevel: text("quran_level").notNull().default("Juz Amma - Initiation Tajwid"),
  administrativeNotes: text("administrative_notes"),
  discountAmount: integer("discount_amount").notNull().default(0),
  discountReason: text("discount_reason"),
  discountApprovedBy: text("discount_approved_by"),
  needsBoarding: boolean("needs_boarding").notNull().default(false),
  isArchived: boolean("is_archived").notNull().default(false),
  isDemo: boolean("is_demo").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const evaluations = pgTable("evaluations", {
  id: serial("id").primaryKey(),
  learnerId: integer("learner_id")
    .notNull()
    .references(() => learners.id, { onDelete: "cascade" }),
  formationId: integer("formation_id")
    .notNull()
    .references(() => formations.id, { onDelete: "cascade" }),
  classGroupId: integer("class_group_id").references(() => classGroups.id, {
    onDelete: "set null",
  }),
  title: text("title").notNull(),
  category: text("category").notNull().default("METIER"), // METIER | INFORMATIQUE | QURAN | EXAMEN_FINAL
  score: doublePrecision("score").notNull(),
  maxScore: integer("max_score").notNull().default(20),
  appreciation: text("appreciation"),
  evaluationDate: text("evaluation_date").notNull(),
  recordedBy: text("recorded_by").notNull(),
  isDemo: boolean("is_demo").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// ==========================================
// 6. FINANCES : PAIEMENTS SCOLARITÉ & TRÉSORERIE
// ==========================================
export const payments = pgTable("payments", {
  id: serial("id").primaryKey(),
  receiptNumber: text("receipt_number").notNull().unique(),
  learnerId: integer("learner_id")
    .notNull()
    .references(() => learners.id, { onDelete: "restrict" }),
  paymentType: text("payment_type").notNull(), // INSCRIPTION | REINSCRIPTION | TRANCHE_1 | TRANCHE_2 | TRANCHE_3 | SCOLARITE_GLOBALE | AUTRE
  amount: integer("amount").notNull(),
  paymentMethod: text("payment_method").notNull().default("ESPECES"), // ESPECES | MOBILE_MONEY | VIREMENT | CHEQUE
  paymentDate: text("payment_date").notNull(),
  reference: text("reference"),
  notes: text("notes"),
  recordedBy: text("recorded_by").notNull(),
  isDemo: boolean("is_demo").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const financialTransactions = pgTable("financial_transactions", {
  id: serial("id").primaryKey(),
  reference: text("reference").notNull().unique(),
  type: text("type").notNull(), // RECETTE | DEPENSE
  category: text("category").notNull(),
  label: text("label").notNull(),
  amount: integer("amount").notNull(),
  transactionDate: text("transaction_date").notNull(),
  paymentMethod: text("payment_method").notNull().default("ESPECES"),
  beneficiaryOrPayer: text("beneficiary_or_payer"),
  notes: text("notes"),
  recordedBy: text("recorded_by").notNull(),
  isDemo: boolean("is_demo").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// ==========================================
// 7. GESTION DES PRÉSENCES APPRENANTS
// ==========================================
export const learnerAttendance = pgTable("learner_attendance", {
  id: serial("id").primaryKey(),
  learnerId: integer("learner_id")
    .notNull()
    .references(() => learners.id, { onDelete: "cascade" }),
  formationId: integer("formation_id")
    .notNull()
    .references(() => formations.id, { onDelete: "cascade" }),
  classGroupId: integer("class_group_id").references(() => classGroups.id, {
    onDelete: "set null",
  }),
  date: text("date").notNull(),
  status: text("status").notNull().default("PRESENT"), // PRESENT | ABSENT | RETARD
  minutesLate: integer("minutes_late").notNull().default(0),
  isJustified: boolean("is_justified").notNull().default(false),
  justification: text("justification"),
  recordedBy: text("recorded_by").notNull(),
  isDemo: boolean("is_demo").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// ==========================================
// 8. HÉBERGEMENT & RESTAURATION
// ==========================================
export const dormRooms = pgTable("dorm_rooms", {
  id: serial("id").primaryKey(),
  roomNumber: text("room_number").notNull().unique(),
  building: text("building").notNull(),
  gender: text("gender").notNull().default("M"),
  capacity: integer("capacity").notNull().default(6),
  status: text("status").notNull().default("DISPONIBLE"), // DISPONIBLE | COMPLET | MAINTENANCE
  equipmentNotes: text("equipment_notes"),
  isDemo: boolean("is_demo").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const roomAssignments = pgTable("room_assignments", {
  id: serial("id").primaryKey(),
  roomId: integer("room_id")
    .notNull()
    .references(() => dormRooms.id, { onDelete: "cascade" }),
  learnerId: integer("learner_id")
    .notNull()
    .references(() => learners.id, { onDelete: "cascade" }),
  bedNumber: text("bed_number").notNull(),
  startDate: text("start_date").notNull(),
  endDate: text("end_date"),
  isActive: boolean("is_active").notNull().default(true),
  notes: text("notes"),
  assignedBy: text("assigned_by").notNull(),
  isDemo: boolean("is_demo").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const boardingMovements = pgTable("boarding_movements", {
  id: serial("id").primaryKey(),
  learnerId: integer("learner_id")
    .notNull()
    .references(() => learners.id, { onDelete: "cascade" }),
  movementType: text("movement_type").notNull(), // SORTIE | ENTREE
  movementDate: text("movement_date").notNull(),
  movementTime: text("movement_time").notNull(),
  destinationOrOrigin: text("destination_or_origin").notNull(),
  reason: text("reason").notNull(),
  authorizedBy: text("authorized_by").notNull(),
  returnedAt: text("returned_at"),
  isDemo: boolean("is_demo").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const mealLogs = pgTable("meal_logs", {
  id: serial("id").primaryKey(),
  mealDate: text("meal_date").notNull(),
  mealType: text("meal_type").notNull(), // PETIT_DEJEUNER | DEJEUNER | DINER
  menu: text("menu").notNull(),
  servingsCount: integer("servings_count").notNull(),
  costEstimate: integer("cost_estimate").notNull().default(0),
  observations: text("observations"),
  recordedBy: text("recorded_by").notNull(),
  isDemo: boolean("is_demo").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const boardingIssues = pgTable("boarding_issues", {
  id: serial("id").primaryKey(),
  roomId: integer("room_id").references(() => dormRooms.id, {
    onDelete: "set null",
  }),
  title: text("title").notNull(),
  description: text("description").notNull(),
  priority: text("priority").notNull().default("MOYENNE"), // BASSE | MOYENNE | HAUTE | URGENTE
  status: text("status").notNull().default("OUVERT"), // OUVERT | EN_COURS | RESOLU
  reportedBy: text("reported_by").notNull(),
  resolvedAt: text("resolved_at"),
  resolutionNotes: text("resolution_notes"),
  isDemo: boolean("is_demo").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// ==========================================
// 9. GESTION ADMINISTRATIVE & DOCUMENTS
// ==========================================
export const administrativeDocuments = pgTable("administrative_documents", {
  id: serial("id").primaryKey(),
  documentNumber: text("document_number").notNull().unique(),
  documentType: text("document_type").notNull(), // ATTESTATION_INSCRIPTION | ATTESTATION_FORMATION | CERTIFICAT_FIN_FORMATION | CARTE_APPRENANT | AUTRE_DOCUMENT
  learnerId: integer("learner_id").references(() => learners.id, {
    onDelete: "set null",
  }),
  title: text("title").notNull(),
  issueDate: text("issue_date").notNull(),
  mention: text("mention"),
  notes: text("notes"),
  isArchived: boolean("is_archived").notNull().default(false),
  issuedBy: text("issued_by").notNull(),
  isDemo: boolean("is_demo").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// ==========================================
// 10. GESTION DES ÉQUIPEMENTS & INVENTAIRE
// ==========================================
export const equipments = pgTable("equipments", {
  id: serial("id").primaryKey(),
  inventoryCode: text("inventory_code").notNull().unique(),
  name: text("name").notNull(),
  category: text("category").notNull(), // INFORMATIQUE | MACHINES_OUTILS | PEDAGOGIQUE | MOBILIER | SOLAIRE_ELECTRIQUE | AUTRE
  formationId: integer("formation_id").references(() => formations.id, {
    onDelete: "set null",
  }),
  totalQuantity: integer("total_quantity").notNull().default(1),
  availableQuantity: integer("available_quantity").notNull().default(1),
  damagedQuantity: integer("damaged_quantity").notNull().default(0),
  condition: text("condition").notNull().default("BON_ETAT"), // NEUF | BON_ETAT | USURE | EN_PANNE | EN_REPARATION
  location: text("location").notNull(),
  acquisitionDate: text("acquisition_date"),
  unitValue: integer("unit_value").notNull().default(0),
  notes: text("notes"),
  isDemo: boolean("is_demo").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const equipmentIncidents = pgTable("equipment_incidents", {
  id: serial("id").primaryKey(),
  equipmentId: integer("equipment_id")
    .notNull()
    .references(() => equipments.id, { onDelete: "cascade" }),
  incidentDate: text("incident_date").notNull(),
  incidentType: text("incident_type").notNull(), // DEGRADATION | PANNE | MAINTENANCE | REPARATION
  quantityAffected: integer("quantity_affected").notNull().default(1),
  description: text("description").notNull(),
  repairCost: integer("repair_cost").notNull().default(0),
  status: text("status").notNull().default("SIGNALE"), // SIGNALE | EN_REPARATION | REPARE | IRREPARABLE
  reportedBy: text("reported_by").notNull(),
  resolvedDate: text("resolved_date"),
  isDemo: boolean("is_demo").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// ==========================================
// 11. COMMUNICATION & ANNONCES
// ==========================================
export const announcements = pgTable("announcements", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  content: text("content").notNull(),
  category: text("category").notNull().default("ANNONCE_INTERNE"), // ANNONCE_INTERNE | NOTIFICATION_URGENTE | INFO_APPRENANTS | ALERTE_PAIEMENT | INFO_PARENTS
  targetAudience: text("target_audience").notNull().default("TOUS"), // TOUS | PERSONNEL | ENSEIGNANTS | APPRENANTS | PARENTS_TUTEURS
  formationId: integer("formation_id").references(() => formations.id, {
    onDelete: "set null",
  }),
  isPinned: boolean("is_pinned").notNull().default(false),
  publishedBy: text("published_by").notNull(),
  isDemo: boolean("is_demo").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const cancelledReceipts = pgTable("cancelled_receipts", {
  id: serial("id").primaryKey(),
  receiptNumber: text("receipt_number").notNull().unique(),
  learnerId: integer("learner_id").notNull(),
  amount: integer("amount").notNull(),
  reason: text("reason").notNull(),
  cancelledBy: text("cancelled_by").notNull(),
  cancelledAt: timestamp("cancelled_at").defaultNow().notNull(),
});

export const quranProgress = pgTable("quran_progress", {
  id: serial("id").primaryKey(),
  learnerId: integer("learner_id").notNull().references(() => learners.id, { onDelete: "cascade" }),
  date: text("date").notNull(),
  type: text("type").notNull(),
  surah: text("surah").notNull(),
  verses: text("verses").notNull().default(""),
  hizb: integer("hizb"),
  mention: text("mention").notNull(),
  recordedBy: text("recorded_by").notNull(),
});

export const learnerNotes = pgTable("learner_notes", {
  id: serial("id").primaryKey(),
  learnerId: integer("learner_id").notNull().references(() => learners.id, { onDelete: "cascade" }),
  date: text("date").notNull(),
  category: text("category").notNull(), // MALADIE | MANQUEMENT | PROGRES | REMARQUE
  content: text("content").notNull(),
  visibleToParent: boolean("visible_to_parent").notNull().default(false),
  recordedBy: text("recorded_by").notNull(),
});

export const parentAccounts = pgTable("parent_accounts", {
  id: serial("id").primaryKey(),
  phone: text("phone").notNull().unique(),
  pinHash: text("pin_hash").notNull(),
});

export const bulletinNotes = pgTable("bulletin_notes", {
  id: serial("id").primaryKey(),
  learnerId: integer("learner_id").notNull().references(() => learners.id, { onDelete: "cascade" }),
  year: text("year").notNull(),
  period: integer("period").notNull(),
  kind: text("kind").notNull(),
  subject: text("subject").notNull(),
  mark: real("mark").notNull(),
}, (t) => [unique().on(t.learnerId, t.year, t.period, t.kind, t.subject)]);

export const bulletinInfo = pgTable("bulletin_info", {
  id: serial("id").primaryKey(),
  learnerId: integer("learner_id").notNull().references(() => learners.id, { onDelete: "cascade" }),
  year: text("year").notNull(),
  period: integer("period").notNull(),
  arabicName: text("arabic_name").notNull().default(""),
  memorisation: text("memorisation").notNull().default(""),
}, (t) => [unique().on(t.learnerId, t.year, t.period)]);

// Cachets et signature : dans la base, jamais dans le code.
export const seals = pgTable("seals", {
  key: text("key").primaryKey(), // directeur | centre
  data: text("data").notNull(),
});
