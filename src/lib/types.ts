import type { UserRole } from "./permissions";

export interface CenterSettings {
  id: number;
  centerName: string;
  shortName: string;
  city: string;
  country: string;
  address: string;
  phone: string;
  email: string;
  academicYear: string;
  directorName: string;
  currency: string;
  registrationFee: number;
  reinscriptionFee: number;
  annualTuitionFee: number;
  tranche1Amount: number;
  tranche2Amount: number;
  tranche3Amount: number;
  updatedAt: string;
}

export interface StaffMember {
  classIds?: string | null;
  id: number;
  staffCode: string;
  firstName: string;
  lastName: string;
  gender: string;
  staffType: string;
  phone: string;
  email: string | null;
  address: string;
  specialty: string;
  qualifications: string | null;
  hireDate: string;
  salary: number;
  status: string;
  notes: string | null;
  isDemo: boolean;
  createdAt: string;
}

export interface StaffAttendanceRecord {
  id: number;
  staffId: number;
  date: string;
  status: string;
  arrivalTime: string | null;
  activitySummary: string | null;
  punches?: string | null;
  recordedBy: string | null;
  isDemo: boolean;
}

export interface Formation {
  id: number;
  code: string;
  name: string;
  description: string;
  quranProgram: string;
  durationMonths: number;
  annualFee: number;
  leadTeacherId: number | null;
  capacity: number;
  syllabus: string;
  progressPercent: number;
  isActive: boolean;
  isDemo: boolean;
}

export interface ClassGroup {
  id: number;
  name: string;
  formationId: number;
  teacherId: number | null;
  quranTeacherId: number | null;
  room: string;
  schedule: string;
  academicYear: string;
  maxStudents: number;
  progressNote: string | null;
  progressPercent: number;
  isDemo: boolean;
}

export interface Learner {
  id: number;
  matricule: string;
  firstName: string;
  lastName: string;
  gender: string;
  birthDate: string;
  birthPlace: string;
  nationality: string;
  photoDataUrl: string | null;
  address: string;
  phone: string | null;
  guardianName: string;
  guardianRelation: string;
  guardianPhone: string;
  guardianProfession: string | null;
  guardianAddress: string | null;
  emergencyContactName: string;
  emergencyContactPhone: string;
  formationId: number;
  classGroupId: number | null;
  enrollmentDate: string;
  academicYear: string;
  isReinscription: boolean;
  status: "ACTIF" | "SUSPENDU" | "DIPLOME" | "ABANDONNE" | string;
  previousSchooling: string | null;
  quranLevel: string;
  administrativeNotes: string | null;
  discountAmount: number;
  discountReason: string | null;
  discountApprovedBy: string | null;
  needsBoarding: boolean;
  isArchived: boolean;
  isDemo: boolean;
  createdAt: string;
}

export interface EvaluationRecord {
  id: number;
  learnerId: number;
  formationId: number;
  classGroupId: number | null;
  title: string;
  category: string;
  score: number;
  maxScore: number;
  appreciation: string | null;
  evaluationDate: string;
  recordedBy: string;
  isDemo: boolean;
}

export interface PaymentRecord {
  id: number;
  receiptNumber: string;
  learnerId: number;
  paymentType: string;
  amount: number;
  paymentMethod: string;
  paymentDate: string;
  reference: string | null;
  notes: string | null;
  recordedBy: string;
  isDemo: boolean;
  createdAt: string;
}

export interface FinancialTransaction {
  id: number;
  reference: string;
  type: "RECETTE" | "DEPENSE";
  category: string;
  label: string;
  amount: number;
  transactionDate: string;
  paymentMethod: string;
  beneficiaryOrPayer: string | null;
  notes: string | null;
  recordedBy: string;
  isDemo: boolean;
}

export interface LearnerAttendanceRecord {
  id: number;
  learnerId: number;
  formationId: number;
  classGroupId: number | null;
  date: string;
  status: "PRESENT" | "ABSENT" | "RETARD" | string;
  minutesLate: number;
  isJustified: boolean;
  justification: string | null;
  recordedBy: string;
  isDemo: boolean;
}

export interface DormRoom {
  id: number;
  roomNumber: string;
  building: string;
  gender: string;
  capacity: number;
  status: string;
  equipmentNotes: string | null;
  isDemo: boolean;
}

export interface RoomAssignment {
  id: number;
  roomId: number;
  learnerId: number;
  bedNumber: string;
  startDate: string;
  endDate: string | null;
  isActive: boolean;
  notes: string | null;
  assignedBy: string;
  isDemo: boolean;
}

export interface BoardingMovement {
  id: number;
  learnerId: number;
  movementType: "SORTIE" | "ENTREE" | string;
  movementDate: string;
  movementTime: string;
  destinationOrOrigin: string;
  reason: string;
  authorizedBy: string;
  returnedAt: string | null;
  isDemo: boolean;
}

export interface MealLog {
  id: number;
  mealDate: string;
  mealType: string;
  menu: string;
  servingsCount: number;
  costEstimate: number;
  observations: string | null;
  recordedBy: string;
  isDemo: boolean;
}

export interface BoardingIssue {
  id: number;
  roomId: number | null;
  title: string;
  description: string;
  priority: string;
  status: string;
  reportedBy: string;
  resolvedAt: string | null;
  resolutionNotes: string | null;
  isDemo: boolean;
}

export interface AdministrativeDocument {
  id: number;
  documentNumber: string;
  documentType: string;
  learnerId: number | null;
  title: string;
  issueDate: string;
  mention: string | null;
  notes: string | null;
  isArchived: boolean;
  issuedBy: string;
  isDemo: boolean;
}

export interface EquipmentItem {
  id: number;
  inventoryCode: string;
  name: string;
  category: string;
  formationId: number | null;
  totalQuantity: number;
  availableQuantity: number;
  damagedQuantity: number;
  condition: string;
  location: string;
  acquisitionDate: string | null;
  unitValue: number;
  notes: string | null;
  isDemo: boolean;
}

export interface EquipmentIncident {
  id: number;
  equipmentId: number;
  incidentDate: string;
  incidentType: string;
  quantityAffected: number;
  description: string;
  repairCost: number;
  status: string;
  reportedBy: string;
  resolvedDate: string | null;
  isDemo: boolean;
}

export interface AnnouncementItem {
  id: number;
  title: string;
  content: string;
  category: string;
  targetAudience: string;
  formationId: number | null;
  isPinned: boolean;
  publishedBy: string;
  isDemo: boolean;
  createdAt: string;
}

export interface UserAccount {
  id: number;
  username: string;
  email: string;
  fullName: string;
  phone: string | null;
  role: UserRole;
  staffId: number | null;
  isActive: boolean;
  isDemo: boolean;
  lastLoginAt: string | null;
  createdAt: string;
}

export interface AuditLogItem {
  id: number;
  userId: number | null;
  userName: string;
  userRole: string;
  action: string;
  module: string;
  entityId: string | null;
  details: string;
  createdAt: string;
}

export interface LoginLogItem {
  id: number;
  userId: number | null;
  usernameAttempt: string;
  role: string | null;
  success: boolean;
  reason: string | null;
  ipAddress: string | null;
  userAgent: string | null;
  createdAt: string;
}

export interface BootstrapPayload {
  feeStatus?: Record<number, boolean>;
  user: {
    id: number;
    username: string;
    email: string;
    fullName: string;
    phone: string | null;
    role: UserRole;
    staffId: number | null;
  };
  settings: CenterSettings;
  formations: Formation[];
  allFormationsCatalog: Formation[];
  classGroups: ClassGroup[];
  learners: Learner[];
  payments: PaymentRecord[];
  financialTransactions: FinancialTransaction[];
  staff: StaffMember[];
  staffAttendance: StaffAttendanceRecord[];
  learnerAttendance: LearnerAttendanceRecord[];
  evaluations: EvaluationRecord[];
  dormRooms: DormRoom[];
  roomAssignments: RoomAssignment[];
  boardingMovements: BoardingMovement[];
  mealLogs: MealLog[];
  boardingIssues: BoardingIssue[];
  administrativeDocuments: AdministrativeDocument[];
  equipments: EquipmentItem[];
  equipmentIncidents: EquipmentIncident[];
  announcements: AnnouncementItem[];
  users: UserAccount[];
  auditLogs: AuditLogItem[];
  loginLogs: LoginLogItem[];
}

export interface LearnerFinancialSummary {
  registrationDue: number;
  tuitionGross: number;
  discount: number;
  tuitionNet: number;
  totalDue: number;
  totalPaid: number;
  registrationPaid: number;
  tuitionPaid: number;
  remainingDue: number;
  tranche1Covered: number;
  tranche2Covered: number;
  tranche3Covered: number;
  tranche1Target: number;
  tranche2Target: number;
  tranche3Target: number;
  paymentStatus: "SOLDE" | "PARTIEL" | "IMPAYE";
}

export function formatFCFA(amount: number): string {
  // Utilisation d'espaces standards lisibles en écran et PDF
  const formatted = Math.round(amount || 0)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  return `${formatted} FCFA`;
}

export function computeLearnerFinance(
  learner: Learner,
  learnerPayments: PaymentRecord[],
  settings: CenterSettings,
  formation?: Formation
): LearnerFinancialSummary {
  const registrationDue = learner.isReinscription
    ? settings?.reinscriptionFee ?? 5000
    : settings?.registrationFee ?? 10000;
  const tuitionGross =
    formation?.annualFee ?? settings?.annualTuitionFee ?? 350000;
  const discount = Math.min(tuitionGross, Math.max(0, learner.discountAmount || 0));
  const tuitionNet = Math.max(0, tuitionGross - discount);
  const totalDue = registrationDue + tuitionNet;

  let registrationPaid = 0;
  let tuitionPaid = 0;

  for (const p of learnerPayments) {
    if (p.paymentType === "INSCRIPTION" || p.paymentType === "REINSCRIPTION") {
      registrationPaid += p.amount;
    } else {
      tuitionPaid += p.amount;
    }
  }

  // Si l'apprenant a versé plus en frais d'inscription, le surplus couvre la scolarité
  if (registrationPaid > registrationDue) {
    tuitionPaid += registrationPaid - registrationDue;
    registrationPaid = registrationDue;
  }

  const totalPaid = registrationPaid + tuitionPaid;
  const remainingDue = Math.max(0, totalDue - totalPaid);

  const t1Target = Math.min(tuitionNet, settings?.tranche1Amount ?? 120000);
  const remAfterT1 = Math.max(0, tuitionNet - t1Target);
  const t2Target = Math.min(remAfterT1, settings?.tranche2Amount ?? 120000);
  const t3Target = Math.max(0, remAfterT1 - t2Target);

  const tranche1Covered = Math.min(t1Target, tuitionPaid);
  const leftForT2 = Math.max(0, tuitionPaid - tranche1Covered);
  const tranche2Covered = Math.min(t2Target, leftForT2);
  const leftForT3 = Math.max(0, leftForT2 - tranche2Covered);
  const tranche3Covered = Math.min(t3Target, leftForT3);

  let paymentStatus: "SOLDE" | "PARTIEL" | "IMPAYE" = "IMPAYE";
  if (remainingDue <= 0) {
    paymentStatus = "SOLDE";
  } else if (totalPaid > 0) {
    paymentStatus = "PARTIEL";
  }

  return {
    registrationDue,
    tuitionGross,
    discount,
    tuitionNet,
    totalDue,
    totalPaid,
    registrationPaid,
    tuitionPaid,
    remainingDue,
    tranche1Covered,
    tranche2Covered,
    tranche3Covered,
    tranche1Target: t1Target,
    tranche2Target: t2Target,
    tranche3Target: t3Target,
    paymentStatus,
  };
}

export const PAYMENT_TYPE_LABELS: Record<string, string> = {
  INSCRIPTION: "Inscription (5 000 FCFA)",
  REINSCRIPTION: "Réinscription (5 000 FCFA)",
  TRANCHE_1: "1ère Tranche (120 000 FCFA)",
  TRANCHE_2: "2ème Tranche (120 000 FCFA)",
  TRANCHE_3: "3ème Tranche (110 000 FCFA)",
  SCOLARITE_GLOBALE: "Règlement Scolarité Annuelle",
  AUTRE: "Autre Versement",
};

export const PAYMENT_METHOD_LABELS: Record<string, string> = {
  ESPECES: "Espèces (Caisse)",
  MOBILE_MONEY: "Mobile Money (MTN / Moov / Celtiis)",
  VIREMENT: "Virement Bancaire",
  CHEQUE: "Chèque",
};

export const DOCUMENT_TYPE_LABELS: Record<string, string> = {
  ATTESTATION_INSCRIPTION: "Attestation d'Inscription",
  ATTESTATION_FORMATION: "Attestation de Formation",
  CERTIFICAT_FIN_FORMATION: "Certificat de Fin de Formation",
  CARTE_APPRENANT: "Carte d'Apprenant",
  AUTRE_DOCUMENT: "Note / Document Administratif",
};
