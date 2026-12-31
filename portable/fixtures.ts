// Fictitious, non-contactable examples. This module never reads a server database.
import { db } from "@/db";
import { and, eq } from "drizzle-orm";
import { catalog } from "@/lib/catalog";
import {
  centerSettings, staff, staffAttendance, users, learners, classGroups, formations,
  learnerAttendance, evaluations, payments, financialTransactions, administrativeDocuments,
  equipments, equipmentIncidents, dormRooms, roomAssignments, mealLogs,
  boardingIssues, boardingMovements, announcements,
} from "@/db/schema";

const today = () => new Date().toISOString().slice(0, 10);
const code = (id: number) => String(id).padStart(2, "0");
const area = "Djougou · Exemple";
const office = "Direction (démo)";
const cashier = "Comptabilité (démo)";

export async function ensureDatabaseInitialized() {
  if ((await db.select({id: users.id}).from(users).limit(1)).length) return;
  const year = new Date().getFullYear() - (new Date().getMonth() < 8 ? 1 : 0);
  await db.insert(centerSettings).values({
    academicYear: `${year}-${year + 1}`,
    directorName: office, phone: "Fictif", email: "centre@example.invalid",
  });
  await db.insert(users).values([
    ["ADMIN", office], ["SECRETARIAT", "Secrétariat (démo)"],
    ["COMPTABLE", cashier], ["ENSEIGNANT", "Enseignant (démo)"],
  ].map(([role, fullName]) => ({
    username: role.toLowerCase(), role, fullName, passwordHash: "",
    email: `${role.toLowerCase()}@example.invalid`, isDemo: true,
  })));
  await db.insert(formations).values(catalog());
  await seedDemoDataset();
}

export async function seedDemoDataset() {
  const date = today();
  const before = new Date(Date.now() - 35 * 86400000).toISOString().slice(0, 10);
  const [{ academicYear }] = await db.select().from(centerSettings).limit(1);
  const instructors = await db.insert(staff).values([
    ["Adama", "Informatique et graphisme", "M"], ["Maryam", "Couture et savonnerie", "F"],
    ["Saïd", "Électricité et énergie solaire", "M"], ["Nour", "Agroécologie et coiffure", "F"],
    ["Ali", "Tajwid et mémorisation", "M"],
  ].map(([firstName, specialty, gender], i) => ({
    firstName, lastName: `Exemple ${i+1}`, gender, specialty, phone: `Contact fictif ${code(i+1)}`,
    staffCode: `TEST-P-${code(i+1)}`, hireDate: before, address: area, isDemo: true,
    staffType: i === 4 ? "ENCADREUR_QURAN" : "ENSEIGNANT",
  }))).returning();
  const [refTeacher, coutureTeacher, solarTeacher, agroHairTeacher, quran] = instructors;
  await db.update(users).set({ staffId: refTeacher.id }).where(and(eq(users.role, "ENSEIGNANT"), eq(users.isDemo, true)));
  const courses: (typeof formations.$inferSelect)[] = [];
  for (const spec of catalog({ refTeacher, coutureTeacher, solarTeacher, agroHairTeacher })) {
    const [course] = await db.update(formations).set({ leadTeacherId: spec.leadTeacherId, progressPercent: spec.progressPercent }).where(eq(formations.code, spec.code)).returning();
    if (course) courses.push(course);
  }
  if (!courses.length) throw new Error("Aucune formation de test disponible");
  const classes = await db.insert(classGroups).values(courses.map((f, i) => ({
    name: `${f.name.split(' +')[0]} · Groupe A`, formationId: f.id, teacherId: f.leadTeacherId,
    quranTeacherId: quran.id, room: `Atelier ${i+1}`, schedule: "Du lundi au vendredi, 8 h – 16 h",
    progressNote: "Travaux pratiques", progressPercent: f.progressPercent, academicYear, isDemo: true,
  }))).returning();
  const names = ["Aïcha", "Amina", "Ibrahim", "Yacine", "Abel", "Fatou", "Noor", "Khadija", "Abdou", "Issa", "Habib", "Sara", "Salma", "Mariam", "Mohamed", "Awa", "Youssouf", "Hana", "Idriss"];
  const people = await db.insert(learners).values(names.map((firstName, i) => {
    const group = classes[i % classes.length];
    const num = code(i + 1);
    return {
      matricule: `TEST-A-${num}`, firstName, lastName: `Exemple ${num}`, gender: [0,1,5].includes(i % 6) ? "F" : "M",
      birthDate: `${2002 + i % 4}-05-${num}`, birthPlace: "Djougou", address: area,
      guardianName: `Tuteur fictif ${num}`, guardianPhone: `Contact fictif ${num}`,
      emergencyContactName: `Contact d’essai ${num}`, emergencyContactPhone: `Urgence fictive ${num}`,
      formationId: group.formationId, classGroupId: group.id, enrollmentDate: i < 16 ? before : date,
      academicYear, status: i === 12 ? "DIPLOME" : i === 13 ? "SUSPENDU" : "ACTIF",
      needsBoarding: i < 4, discountAmount: i === 1 ? 25000 : 0, isDemo: true,
      discountReason: i === 1 ? "Bourse pédagogique (exemple)" : null,
    };
  })).returning();
  await db.insert(learnerAttendance).values(people.filter(l => l.status === "ACTIF").map((l, i) => ({
    learnerId: l.id, classGroupId: l.classGroupId, formationId: l.formationId, date,
    status: i === 1 ? "ABSENT" : i === 3 ? "RETARD" : "PRESENT",
    minutesLate: i === 3 ? 15 : 0, recordedBy: "Appel (démo)", isDemo: true,
  })));
  await db.insert(staffAttendance).values({ staffId: refTeacher.id, date, arrivalTime: "07:45", activitySummary: "Encadrement de l’atelier de graphisme", recordedBy: office, isDemo: true });
  await db.insert(evaluations).values(people.slice(0, 6).map((l, i) => ({
    learnerId: l.id, classGroupId: l.classGroupId, formationId: l.formationId, title: "Travaux pratiques · Module 1",
    score: 12 + i, appreciation: "Travail régulier", evaluationDate: date, recordedBy: "Équipe pédagogique (démo)", isDemo: true,
  })));
  const receipts: (typeof payments.$inferInsert)[] = [];
  for (const [i, l] of people.slice(0, 15).entries()) {
    const installments = i % 3 === 0 ? [5000, 350000] : i % 3 === 1 ? [5000, 120000, 50000] : [5000, 60000];
    for (const [n, amount] of installments.entries()) {
      receipts.push({ receiptNumber: `TEST-R-${code(receipts.length+1)}`, learnerId: l.id,
        paymentDate: n === 0 ? before : date, amount, paymentType: n === 0 ? "INSCRIPTION" : amount === 350000 ? "SCOLARITE_GLOBALE" : `TRANCHE_${n}`,
        paymentMethod: i % 2 === 1 ? "MOBILE_MONEY" : "ESPECES", recordedBy: cashier, isDemo: true });
    }
  }
  await db.insert(payments).values(receipts);
  await db.insert(financialTransactions).values([
    { type: "RECETTE", category: "VENTE_ATELIER", label: "Vente de savons (essai)", amount: 58000, transactionDate: date, reference: "TEST-F-01", recordedBy: cashier, isDemo: true },
    { type: "DEPENSE", category: "EQUIPEMENT", label: "Matériel de couture (essai)", amount: 90000, transactionDate: date, reference: "TEST-F-02", recordedBy: cashier, isDemo: true },
  ]);
  const rooms = await db.insert(dormRooms).values(["F", "M"].map((gender, i) => ({
    gender, building: `Pavillon ${i+1}`, roomNumber: `TEST-CH-${i+1}`, capacity: 6, isDemo: true,
  }))).returning();
  await db.insert(roomAssignments).values(people.slice(0,4).map((l, i) => ({
    roomId: rooms[l.gender === "F" ? 0 : 1].id, learnerId: l.id, bedNumber: `Lit ${i % 2 + 1}`, startDate: before, assignedBy: office, isDemo: true,
  })));
  await db.insert(boardingMovements).values({ learnerId: people[0].id, movementType: "SORTIE", movementDate: date, movementTime: "13:30", destinationOrOrigin: "Bibliothèque", reason: "Recherche documentaire", authorizedBy: office, isDemo: true });
  await db.insert(mealLogs).values({ mealType: "DEJEUNER", mealDate: date, menu: "Riz aux légumes et poisson grillé", servingsCount: 17, costEstimate: 17000, recordedBy: office, isDemo: true });
  await db.insert(boardingIssues).values({ roomId: rooms[0].id, title: "Éclairage à contrôler", description: "Une lampe est à remplacer.", reportedBy: office, isDemo: true });
  await db.insert(administrativeDocuments).values({ documentNumber: "TEST-D-01", documentType: "ATTESTATION_INSCRIPTION", learnerId: people[0].id, issueDate: date, title: "Attestation d’inscription (exemple)", issuedBy: office, isDemo: true });
  const stock = await db.insert(equipments).values([
    ["Ordinateur portable", "INFORMATIQUE", 2], ["Machine à coudre", "MACHINES_OUTILS", 0], ["Panneau solaire", "SOLAIRE_ELECTRIQUE", 3], ["Manuel de Tajwid", "PEDAGOGIQUE", -1],
  ].map(([name, category, index], i) => ({
    name: String(name), category: String(category), formationId: courses[Number(index)]?.id,
    inventoryCode: `TEST-E-${i+1}`, location: `Salle ${i+1}`, totalQuantity: 10, availableQuantity: i ? 10 : 9, damagedQuantity: i ? 0 : 1, isDemo: true,
  }))).returning();
  await db.insert(equipmentIncidents).values({equipmentId: stock[0].id, incidentDate: date, incidentType: "PANNE", description: "Chargeur à remplacer (exemple)", reportedBy: office, isDemo: true});
  await db.insert(announcements).values([
    { title: "Journée de présentation des ateliers", content: "Chaque groupe est invité à présenter un projet de fin de module.", isPinned: true, targetAudience: "TOUS", publishedBy: office, isDemo: true },
    { title: "Rappel de la deuxième tranche", content: "Exemple d’alerte de paiement aux familles. Aucun règlement n’est demandé dans cette démo.", category: "ALERTE_PAIEMENT", targetAudience: "PARENTS_TUTEURS", publishedBy: cashier, isDemo: true },
  ]);
}

export async function purgeAllDemoData() {
  for (const table of [equipmentIncidents, equipments, boardingIssues, mealLogs, boardingMovements, roomAssignments, dormRooms, administrativeDocuments, announcements, learnerAttendance, evaluations, payments, financialTransactions, learners, classGroups, staffAttendance, staff]) {
    await db.delete(table).where(eq(table.isDemo, true));
  }
}
