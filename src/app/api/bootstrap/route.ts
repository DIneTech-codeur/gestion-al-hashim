import { computeLearnerFinance } from "@/lib/types";
import { teachingScope, extraClassIds } from "@/lib/teaching-scope";
import { db } from "@/db";
import {
  administrativeDocuments,
  announcements,
  auditLogs,
  boardingIssues,
  boardingMovements,
  centerSettings,
  classGroups,
  dormRooms,
  equipmentIncidents,
  equipments,
  evaluations,
  financialTransactions,
  formations,
  learnerAttendance,
  learners,
  loginLogs,
  mealLogs,
  payments,
  roomAssignments,
  staff,
  staffAttendance,
  users,
} from "@/db/schema";
import { desc } from "drizzle-orm";
import { requireApiAuth } from "@/lib/auth";
import { ensureDatabaseInitialized } from "@/lib/seed";

export const dynamic = "force-dynamic";

export async function GET() {
  await ensureDatabaseInitialized();
  const auth = await requireApiAuth();
  if (!auth.ok) return auth.response;

  const { user } = auth;
  const role = user.role;

  const [settings] = await db.select().from(centerSettings).limit(1);
  const allFormations = await db
    .select()
    .from(formations)
    .orderBy(formations.id);
  const allClassGroups = await db
    .select()
    .from(classGroups)
    .orderBy(desc(classGroups.id));

  const scope = teachingScope(user, allFormations, allClassGroups, user.staffId ? await extraClassIds(user.staffId) : []);
  const visibleCourses = allFormations.filter(f => scope.courseIds.has(f.id));
  const visibleGroups = allClassGroups.filter(c => scope.classIds.has(c.id));
  const rawLearners = await db.select().from(learners).orderBy(desc(learners.id));
  const visibleLearners = rawLearners.filter(scope.includes).map(l => {
    if (role === "ADMIN") return l;
    if (role === "COMPTABLE") return {
      ...l, birthDate: "", birthPlace: "", nationality: "", photoDataUrl: null,
      previousSchooling: null, administrativeNotes: null, quranLevel: "",
      address: "", guardianAddress: null, guardianProfession: null, emergencyContactName: "", emergencyContactPhone: "",
    };
    const neutral = { ...l, discountAmount: 0, discountReason: null, discountApprovedBy: null };
    if (role === "ENSEIGNANT") return {...neutral, administrativeNotes: null, guardianAddress: null, guardianProfession: null, address: ""};
    return neutral;
  });
  // Les photos se chargent une par une, à l'affichage.
  const lightLearners = visibleLearners.map(l => ({ ...l, photoDataUrl: l.photoDataUrl ? `/api/learners/photo?id=${l.id}&v=${l.photoDataUrl.length}` : l.photoDataUrl }));
  const visibleLearnerIds = new Set(visibleLearners.map(l => l.id));

  // Personnel : vue complète RH pour ADMIN, annuaire pédagogique restreint pour les autres
  const rawStaff = await db.select().from(staff).orderBy(desc(staff.id));
  const visibleStaff =
    role === "ADMIN"
      ? rawStaff
      : rawStaff.map((s) => ({
          id: s.id,
          staffCode: s.staffCode,
          firstName: s.firstName,
          lastName: s.lastName,
          gender: s.gender,
          staffType: s.staffType,
          phone: s.phone,
          email: s.email,
          address: "",
          specialty: s.specialty,
          qualifications: s.qualifications,
          hireDate: s.hireDate,
          salary: 0,
          status: s.status,
          notes: null,
          isDemo: s.isDemo,
          createdAt: s.createdAt,
        }));

  const visibleStaffAttendance =
    role === "ADMIN"
      ? await db
          .select()
          .from(staffAttendance)
          .orderBy(desc(staffAttendance.date), desc(staffAttendance.id))
      : [];

  // Finances : strictement réservées à ADMIN et COMPTABLE
  const canSeeFinances = role === "ADMIN" || role === "COMPTABLE";
  const visiblePayments = canSeeFinances
    ? await db
        .select()
        .from(payments)
        .orderBy(desc(payments.paymentDate), desc(payments.id))
    : [];

  // Secrétariat : l'état seulement, jamais les montants.
  let feeStatus: Record<number, boolean> | undefined;
  if (role === "SECRETARIAT") {
    const all = await db.select().from(payments);
    feeStatus = Object.fromEntries(visibleLearners.map((l) => [l.id, computeLearnerFinance(l as never, all.filter((p) => p.learnerId === l.id) as never, settings as never, allFormations.find((f) => f.id === l.formationId) as never).remainingDue <= 0]));
  }

  const visibleTransactions = canSeeFinances
    ? await db
        .select()
        .from(financialTransactions)
        .orderBy(
          desc(financialTransactions.transactionDate),
          desc(financialTransactions.id)
        )
    : [];

  // Présences & évaluations
  const canSeePedagogy =
    role === "ADMIN" || role === "SECRETARIAT" || role === "ENSEIGNANT";
  const rawAttendance = canSeePedagogy
    ? await db
        .select()
        .from(learnerAttendance)
        .orderBy(desc(learnerAttendance.date), desc(learnerAttendance.id))
    : [];
  const visibleAttendance =
    role === "ENSEIGNANT"
      ? rawAttendance.filter((a) => visibleLearnerIds.has(a.learnerId) && scope.includes(a))
      : rawAttendance;

  const rawEvaluations = canSeePedagogy
    ? await db
        .select()
        .from(evaluations)
        .orderBy(desc(evaluations.evaluationDate), desc(evaluations.id))
    : [];
  const visibleEvaluations =
    role === "ENSEIGNANT"
      ? rawEvaluations.filter((e) => visibleLearnerIds.has(e.learnerId) && scope.includes(e))
      : rawEvaluations;

  // Hébergement : réservé à ADMIN et SECRETARIAT
  const canSeeBoarding = role === "ADMIN" || role === "SECRETARIAT";
  const visibleRooms = canSeeBoarding
    ? await db.select().from(dormRooms).orderBy(dormRooms.roomNumber)
    : [];
  const visibleAssignments = canSeeBoarding
    ? await db
        .select()
        .from(roomAssignments)
        .orderBy(desc(roomAssignments.id))
    : [];
  const visibleMovements = canSeeBoarding
    ? await db
        .select()
        .from(boardingMovements)
        .orderBy(desc(boardingMovements.id))
    : [];
  const visibleMeals = canSeeBoarding
    ? await db
        .select()
        .from(mealLogs)
        .orderBy(desc(mealLogs.mealDate), desc(mealLogs.id))
    : [];
  const visibleBoardingIssues = canSeeBoarding
    ? await db.select().from(boardingIssues).orderBy(desc(boardingIssues.id))
    : [];

  // Documents administratifs : ADMIN et SECRETARIAT
  const canSeeDocs = role === "ADMIN" || role === "SECRETARIAT";
  const visibleDocuments = canSeeDocs
    ? await db
        .select()
        .from(administrativeDocuments)
        .orderBy(desc(administrativeDocuments.id))
    : [];

  // Équipements : ADMIN, SECRETARIAT, ENSEIGNANT
  const canSeeEquipments =
    role === "ADMIN" || role === "SECRETARIAT" || role === "ENSEIGNANT";
  const visibleEquipments = canSeeEquipments
    ? await db.select().from(equipments).orderBy(desc(equipments.id))
    : [];
  const visibleEquipmentIncidents = canSeeEquipments
    ? await db
        .select()
        .from(equipmentIncidents)
        .orderBy(desc(equipmentIncidents.id))
    : [];

  // Communication : visible à tous
  const visibleAnnouncements = await db
    .select()
    .from(announcements)
    .orderBy(desc(announcements.isPinned), desc(announcements.id));

  // Sécurité & comptes : strictement ADMIN
  const rawUsers =
    role === "ADMIN"
      ? await db.select().from(users).orderBy(users.id)
      : [];
  const safeUsers = rawUsers.map((u) => ({
    id: u.id,
    username: u.username,
    email: u.email,
    fullName: u.fullName,
    phone: u.phone,
    role: u.role,
    staffId: u.staffId,
    isActive: u.isActive,
    isDemo: u.isDemo,
    lastLoginAt: u.lastLoginAt,
    createdAt: u.createdAt,
  }));

  const visibleAuditLogs =
    role === "ADMIN"
      ? await db
          .select()
          .from(auditLogs)
          .orderBy(desc(auditLogs.id))
          .limit(150)
      : [];

  const visibleLoginLogs =
    role === "ADMIN"
      ? await db
          .select()
          .from(loginLogs)
          .orderBy(desc(loginLogs.id))
          .limit(150)
      : [];

  return Response.json({
    user,
    settings,
    formations: visibleCourses,
    allFormationsCatalog: visibleCourses,
    classGroups: visibleGroups,
    learners: lightLearners,
    feeStatus,
    payments: visiblePayments,
    financialTransactions: visibleTransactions,
    staff: visibleStaff.map((s) => ({ ...s, photoDataUrl: undefined })),
    staffAttendance: visibleStaffAttendance,
    learnerAttendance: visibleAttendance,
    evaluations: visibleEvaluations,
    dormRooms: visibleRooms,
    roomAssignments: visibleAssignments,
    boardingMovements: visibleMovements,
    mealLogs: visibleMeals,
    boardingIssues: visibleBoardingIssues,
    administrativeDocuments: visibleDocuments,
    equipments: visibleEquipments,
    equipmentIncidents: visibleEquipmentIncidents,
    announcements: visibleAnnouncements,
    users: safeUsers,
    auditLogs: visibleAuditLogs,
    loginLogs: visibleLoginLogs,
  });
}
