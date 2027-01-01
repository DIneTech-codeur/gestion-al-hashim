import { db } from "@/db";
import {
  administrativeDocuments,
  announcements,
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
  mealLogs,
  payments,
  roomAssignments,
  staff,
  staffAttendance,
  users,
} from "@/db/schema";
import { hashPassword } from "./auth";
import { eq, sql } from "drizzle-orm";
import { catalog } from "./catalog";
import { currentAcademicYear, isLocalWorkshop } from "./deployment";

let initPromise: Promise<void> | null = null;

export async function ensureDatabaseInitialized(): Promise<void> {
  if (!initPromise) {
    initPromise = runInitialization().catch((err) => {
      initPromise = null;
      throw err;
    });
  }
  return initPromise;
}

async function runInitialization(): Promise<void> {
  const existingUsers = await db.select().from(users).limit(1);
  if (existingUsers.length > 0) {
    return;
  }

  // Remote installs start with the six courses and ONE private account, never
  // the local accounts or examples. Concurrent cold starts share one lock.
  if (!isLocalWorkshop()) {
    const email = process.env.ALHASHIM_ADMIN_EMAIL?.trim().toLowerCase();
    const password = process.env.ALHASHIM_ADMIN_PASSWORD;
    if (!email?.includes("@") || !password || password.length < 12 || (process.env.SESSION_SECRET?.length ?? 0) < 32) {
      throw new Error("Configuration privée du centre incomplète.");
    }
    await db.transaction(async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(82764251)`);
      if ((await tx.select({id: users.id}).from(users).limit(1)).length) return;
      if (!(await tx.select({id: centerSettings.id}).from(centerSettings).limit(1)).length) {
        await tx.insert(centerSettings).values({ academicYear: currentAcademicYear(), email });
      }
      await tx.insert(formations).values(catalog()).onConflictDoNothing();
      await tx.insert(users).values({username: "admin", email, fullName: "Direction AL-HASHIM", role: "ADMIN", passwordHash: hashPassword(password)});
    });
    return;
  }

  // Limité aux nouvelles bases de développement locales. Aucune valeur de
  // connexion fixe n’est livrée avec le projet. La démo HTML est indépendante.
  const localDemoPassword = process.env.ALHASHIM_LOCAL_DEMO_PASSWORD;
  if (!localDemoPassword || localDemoPassword.length < 12 || localDemoPassword.length > 256) {
    throw new Error("Configurez un compte administrateur privé ou un mot de passe pour les exemples locaux.");
  }

  // Initialisation des exemples dans l’environnement local uniquement.
  const existingSettings = await db.select().from(centerSettings).limit(1);
  if (existingSettings.length === 0) {
    await db.insert(centerSettings).values({
      centerName: "Atelier d'Apprentissage du Quran et des Métiers AL-HASHIM",
      shortName: "AL-HASHIM",
      city: "Djougou",
      country: "Bénin",
      address:
        "Quartier Zountori, Route de Parakou, Djougou (Département de la Donga), Bénin",
      phone: "+229 01 97 48 32 15",
      email: "direction@al-hashim-djougou.bj",
      academicYear: "2025-2026",
      directorName: "Cheikh Ibrahim Al-Hashim",
      currency: "FCFA",
      registrationFee: 10000,
      annualTuitionFee: 400000,
      tranche1Amount: 150000,
      tranche2Amount: 150000,
      tranche3Amount: 100000,
    });
  }

  // 2. Personnel de référence (enseignant référent + encadreurs démonstration)
  const insertedStaff = await db
    .insert(staff)
    .values([
      {
        staffCode: "PERS-2026-001",
        firstName: "Souleymane",
        lastName: "Kora",
        gender: "M",
        staffType: "ENSEIGNANT",
        phone: "+229 01 96 11 22 33",
        email: "s.kora@al-hashim-djougou.bj",
        address: "Quartier Madina, Djougou",
        specialty: "Informatique, Graphisme & Montage Vidéo",
        qualifications: "Licence Professionnelle Multimédia & Tajwid Certifié",
        hireDate: "2024-09-01",
        salary: 145000,
        status: "ACTIF",
        notes: "Coordonnateur du pôle numérique et enseignant référent.",
        isDemo: true,
      },
      {
        staffCode: "PERS-2026-002",
        firstName: "Halimatou",
        lastName: "Baparapé",
        gender: "F",
        staffType: "ENSEIGNANT",
        phone: "+229 01 97 55 44 12",
        email: "h.baparape@al-hashim-djougou.bj",
        address: "Quartier Taïfa, Djougou",
        specialty: "Couture, Stylisme-Modélisme & Savonnerie artisanale",
        qualifications: "Maîtrise Artisanale CQM & Pédagogie Professionnelle",
        hireDate: "2024-09-15",
        salary: 130000,
        status: "ACTIF",
        notes: "[DÉMO] Formatrice principale ateliers Couture et Savonnerie.",
        isDemo: true,
      },
      {
        staffCode: "PERS-2026-003",
        firstName: "Mouhamadou",
        lastName: "Sabi",
        gender: "M",
        staffType: "ENSEIGNANT",
        phone: "+229 01 95 80 19 40",
        email: "m.sabi@al-hashim-djougou.bj",
        address: "Quartier Bariénou, Djougou",
        specialty: "Installation Électrique Bâtiment & Systèmes Solaires PV",
        qualifications: "Technicien Supérieur Énergie Solaire & Électrotechnique",
        hireDate: "2024-10-01",
        salary: 150000,
        status: "ACTIF",
        notes: "[DÉMO] Responsable de l'atelier Énergie Solaire et maintenance.",
        isDemo: true,
      },
      {
        staffCode: "PERS-2026-004",
        firstName: "Oustaz Mahmoud",
        lastName: "Alassane",
        gender: "M",
        staffType: "ENCADREUR_QURAN",
        phone: "+229 01 94 32 10 88",
        email: "m.alassane@al-hashim-djougou.bj",
        address: "Quartier Zountori, Djougou",
        specialty: "Hifz Al-Quran, Tajwid, Fiqh & Éducation Islamique",
        qualifications: "Hafiz Al-Quran — Diplômé d'Études Islamiques",
        hireDate: "2023-09-01",
        salary: 135000,
        status: "ACTIF",
        notes: "[DÉMO] Encadreur principal des séances matinales de Quran.",
        isDemo: true,
      },
      {
        staffCode: "PERS-2026-005",
        firstName: "Rachidatou",
        lastName: "Yarou",
        gender: "F",
        staffType: "ENSEIGNANT",
        phone: "+229 01 91 77 65 20",
        email: "r.yarou@al-hashim-djougou.bj",
        address: "Quartier Sérou, Djougou",
        specialty: "Coiffure Esthétique & Agro-pastoralisme",
        qualifications: "Certificat de Qualification aux Métiers & Agroécologie",
        hireDate: "2025-01-10",
        salary: 125000,
        status: "ACTIF",
        notes: "[DÉMO] Encadrement Coiffure et Maraîchage.",
        isDemo: true,
      },
    ])
    .returning();

  const refTeacher = insertedStaff[0];
  const coutureTeacher = insertedStaff[1];
  const solarTeacher = insertedStaff[2];
  const quranTeacher = insertedStaff[3];
  const agroHairTeacher = insertedStaff[4];

  // 3. Comptes utilisateurs pour les 4 niveaux d'accès exigés
  await db.insert(users).values([
    {
      username: "admin",
      email: "admin@al-hashim-djougou.bj",
      passwordHash: hashPassword(localDemoPassword),
      fullName: "Cheikh Ibrahim Al-Hashim",
      phone: "+229 01 97 48 32 15",
      role: "ADMIN",
      staffId: null,
      isActive: true,
      isDemo: true,
    },
    {
      username: "secretariat",
      email: "secretariat@al-hashim-djougou.bj",
      passwordHash: hashPassword(localDemoPassword),
      fullName: "Mme Aïchatou Zato",
      phone: "+229 01 97 01 23 45",
      role: "SECRETARIAT",
      staffId: null,
      isActive: true,
      isDemo: true,
    },
    {
      username: "comptable",
      email: "comptabilite@al-hashim-djougou.bj",
      passwordHash: hashPassword(localDemoPassword),
      fullName: "M. Abdoulaye Bio",
      phone: "+229 01 96 44 55 66",
      role: "COMPTABLE",
      staffId: null,
      isActive: true,
      isDemo: true,
    },
    {
      username: "enseignant",
      email: "s.kora@al-hashim-djougou.bj",
      passwordHash: hashPassword(localDemoPassword),
      fullName: "Oustaz Souleymane Kora",
      phone: "+229 01 96 11 22 33",
      role: "ENSEIGNANT",
      staffId: refTeacher.id,
      isActive: true,
      isDemo: true,
    },
  ]);

  // 4. Les 6 formations officielles exigées dans le cahier des charges
  const insertedFormations = await db.insert(formations)
    .values(catalog({ refTeacher, coutureTeacher, solarTeacher, agroHairTeacher }))
    .returning();

  await seedDemoDataset(insertedFormations, {
    refTeacherId: refTeacher.id,
    coutureTeacherId: coutureTeacher.id,
    solarTeacherId: solarTeacher.id,
    quranTeacherId: quranTeacher.id,
    agroHairTeacherId: agroHairTeacher.id,
  });
}

export async function seedDemoDataset(
  allFormations?: (typeof formations.$inferSelect)[],
  teacherIds?: {
    refTeacherId: number;
    coutureTeacherId: number;
    solarTeacherId: number;
    quranTeacherId: number;
    agroHairTeacherId: number;
  }
): Promise<void> {
  const fList = allFormations ?? (await db.select().from(formations));
  if (fList.length === 0) return;

  const staffList = await db.select().from(staff);
  const defaultTeacherId = teacherIds?.refTeacherId ?? staffList[0]?.id ?? null;
  const coutureId = teacherIds?.coutureTeacherId ?? staffList[1]?.id ?? defaultTeacherId;
  const solarId = teacherIds?.solarTeacherId ?? staffList[2]?.id ?? defaultTeacherId;
  const quranId = teacherIds?.quranTeacherId ?? staffList[3]?.id ?? defaultTeacherId;
  const agroId = teacherIds?.agroHairTeacherId ?? staffList[4]?.id ?? defaultTeacherId;

  const fCouture = fList[0];
  const fSavon = fList[1] ?? fList[0];
  const fInfo = fList[2] ?? fList[0];
  const fSolar = fList[3] ?? fList[0];
  const fAgro = fList[4] ?? fList[0];
  const fCoif = fList[5] ?? fList[0];

  // Classes / Groupes [DÉMO]
  const insertedClasses = await db
    .insert(classGroups)
    .values([
      {
        name: "Couture Promo A (2025-2026)",
        formationId: fCouture.id,
        teacherId: coutureId,
        quranTeacherId: quranId,
        room: "Atelier Couture 1",
        schedule: "Lun-Ven : 07h30-09h30 Quran | 10h00-16h30 Atelier & Info",
        academicYear: "2025-2026",
        maxStudents: 25,
        progressNote: "Coupe des tenues traditionnelles brodées et initiation Excel",
        progressPercent: 64,
        isDemo: true,
      },
      {
        name: "Multimédia & Informatique G1",
        formationId: fInfo.id,
        teacherId: defaultTeacherId,
        quranTeacherId: quranId,
        room: "Labo Numérique Al-Khawarizmi",
        schedule: "Lun-Ven : 07h30-09h30 Quran | 10h00-17h00 Studio & Code",
        academicYear: "2025-2026",
        maxStudents: 20,
        progressNote: "Cadrage multi-caméras et montage documentaire institutionnel",
        progressPercent: 70,
        isDemo: true,
      },
      {
        name: "Énergie Solaire & Élec G1",
        formationId: fSolar.id,
        teacherId: solarId,
        quranTeacherId: quranId,
        room: "Atelier Électrotechnique",
        schedule: "Lun-Ven : 07h30-09h30 Quran | 10h00-16h30 Pratique Solaire",
        academicYear: "2025-2026",
        maxStudents: 20,
        progressNote: "Câblage d'armoires hybrides et dimensionnement kits 3kVA",
        progressPercent: 60,
        isDemo: true,
      },
      {
        name: "Savonnerie & Cosmétique G1",
        formationId: fSavon.id,
        teacherId: coutureId,
        quranTeacherId: quranId,
        room: "Laboratoire Savonnerie",
        schedule: "Lun-Ven : 07h30-09h30 Quran | 10h00-16h00 Formulation",
        academicYear: "2025-2026",
        maxStudents: 20,
        progressNote: "Production de savons au beurre de karité et neem",
        progressPercent: 55,
        isDemo: true,
      },
      {
        name: "Agro-Pastorale & Info G1",
        formationId: fAgro.id,
        teacherId: agroId,
        quranTeacherId: quranId,
        room: "Ferme École Al-Hashim",
        schedule: "Lun-Sam : 07h00-09h00 Quran | 09h30-16h00 Ferme & Gestion",
        academicYear: "2025-2026",
        maxStudents: 25,
        progressNote: "Suivi des planches maraîchères et bande de poulets locaux",
        progressPercent: 52,
        isDemo: true,
      },
      {
        name: "Coiffure Moderne & Gestion G1",
        formationId: fCoif.id,
        teacherId: agroId,
        quranTeacherId: quranId,
        room: "Salon École Khadija",
        schedule: "Lun-Ven : 07h30-09h30 Quran | 10h00-16h30 Pratique Salon",
        academicYear: "2025-2026",
        maxStudents: 20,
        progressNote: "Soins capillaires naturels et gestion clientèle sur PC",
        progressPercent: 58,
        isDemo: true,
      },
    ])
    .returning();

  const today = new Date().toISOString().slice(0, 10);
  const currentMonth = today.slice(0, 7);

  // Apprenants [DÉMO] clairement identifiés
  const insertedLearners = await db
    .insert(learners)
    .values([
      {
        matricule: "ALH-2026-0001",
        firstName: "Abdoul-Malik",
        lastName: "Ouorou",
        gender: "M",
        birthDate: "2006-04-12",
        birthPlace: "Djougou",
        nationality: "Béninoise",
        address: "Quartier Zountori, Djougou",
        phone: "+229 01 97 81 10 01",
        guardianName: "El-Hadj Sani Ouorou",
        guardianRelation: "Père",
        guardianPhone: "+229 01 97 12 34 56",
        guardianProfession: "Commerçant",
        guardianAddress: "Quartier Zountori, Djougou",
        emergencyContactName: "El-Hadj Sani Ouorou",
        emergencyContactPhone: "+229 01 97 12 34 56",
        formationId: fInfo.id,
        classGroupId: insertedClasses[1].id,
        enrollmentDate: "2025-10-02",
        academicYear: "2025-2026",
        isReinscription: false,
        status: "ACTIF",
        previousSchooling: "BEPC obtenu au CEG 1 Djougou",
        quranLevel: "5 Hizb mémorisés — Tajwid intermédiaire",
        administrativeNotes: "Dossier complet fourni (acte de naissance, photos, fiche sanitaire).",
        discountAmount: 0,
        needsBoarding: true,
        isArchived: false,
        isDemo: true,
      },
      {
        matricule: "ALH-2026-0002",
        firstName: "Fathia",
        lastName: "Dramane",
        gender: "F",
        birthDate: "2007-08-23",
        birthPlace: "Parakou",
        nationality: "Béninoise",
        address: "Quartier Madina, Djougou",
        phone: "+229 01 96 72 20 02",
        guardianName: "Hadjia Mariam Dramane",
        guardianRelation: "Mère",
        guardianPhone: "+229 01 96 45 78 90",
        guardianProfession: "Couturière",
        guardianAddress: "Quartier Madina, Djougou",
        emergencyContactName: "Hadjia Mariam Dramane",
        emergencyContactPhone: "+229 01 96 45 78 90",
        formationId: fCouture.id,
        classGroupId: insertedClasses[0].id,
        enrollmentDate: "2025-10-05",
        academicYear: "2025-2026",
        isReinscription: false,
        status: "ACTIF",
        previousSchooling: "Niveau 4ème secondaire",
        quranLevel: "Juz Amma + Juz Tabarak",
        administrativeNotes: "Excellente assiduité aux cours coraniques et d'atelier.",
        discountAmount: 25000,
        discountReason: "Bourse sociale orphelinat approuvée par la Direction",
        discountApprovedBy: "Cheikh Ibrahim Al-Hashim",
        needsBoarding: true,
        isArchived: false,
        isDemo: true,
      },
      {
        matricule: "ALH-2026-0003",
        firstName: "Ismaël",
        lastName: "Tchaboué",
        gender: "M",
        birthDate: "2005-11-03",
        birthPlace: "Bassila",
        nationality: "Béninoise",
        address: "Bassila / Interne à Djougou",
        phone: "+229 01 95 33 11 03",
        guardianName: "Moussa Tchaboué",
        guardianRelation: "Oncle",
        guardianPhone: "+229 01 95 60 70 80",
        guardianProfession: "Agriculteur",
        guardianAddress: "Bassila Centre",
        emergencyContactName: "Moussa Tchaboué",
        emergencyContactPhone: "+229 01 95 60 70 80",
        formationId: fSolar.id,
        classGroupId: insertedClasses[2].id,
        enrollmentDate: "2025-10-10",
        academicYear: "2025-2026",
        isReinscription: false,
        status: "ACTIF",
        previousSchooling: "CAP Électricité partiel",
        quranLevel: "3 Hizb — Lecture fluide",
        administrativeNotes: "En attente du règlement de la 2ème et 3ème tranche.",
        discountAmount: 0,
        needsBoarding: true,
        isArchived: false,
        isDemo: true,
      },
      {
        matricule: "ALH-2026-0004",
        firstName: "Zaynab",
        lastName: "Assouma",
        gender: "F",
        birthDate: "2006-02-17",
        birthPlace: "Djougou",
        nationality: "Béninoise",
        address: "Quartier Bariénou, Djougou",
        phone: "+229 01 94 21 54 04",
        guardianName: "Ibrahim Assouma",
        guardianRelation: "Père",
        guardianPhone: "+229 01 94 11 22 99",
        guardianProfession: "Enseignant retraité",
        guardianAddress: "Quartier Bariénou, Djougou",
        emergencyContactName: "Ibrahim Assouma",
        emergencyContactPhone: "+229 01 94 11 22 99",
        formationId: fSavon.id,
        classGroupId: insertedClasses[3].id,
        enrollmentDate: "2025-10-14",
        academicYear: "2025-2026",
        isReinscription: false,
        status: "ACTIF",
        previousSchooling: "Niveau Terminale",
        quranLevel: "10 Hizb mémorisés",
        administrativeNotes: "Scolarité intégralement soldée.",
        discountAmount: 0,
        needsBoarding: false,
        isArchived: false,
        isDemo: true,
      },
      {
        matricule: "ALH-2026-0005",
        firstName: "Bilal",
        lastName: "Gado",
        gender: "M",
        birthDate: "2004-07-29",
        birthPlace: "Natitingou",
        nationality: "Béninoise",
        address: "Quartier Sérou, Djougou",
        phone: "+229 01 91 55 88 05",
        guardianName: "Issifou Gado",
        guardianRelation: "Père",
        guardianPhone: "+229 01 91 40 50 60",
        guardianProfession: "Éleveur",
        guardianAddress: "Natitingou",
        emergencyContactName: "Issifou Gado",
        emergencyContactPhone: "+229 01 91 40 50 60",
        formationId: fAgro.id,
        classGroupId: insertedClasses[4].id,
        enrollmentDate: `${currentMonth}-02`,
        academicYear: "2025-2026",
        isReinscription: false,
        status: "ACTIF",
        previousSchooling: "Niveau 3ème",
        quranLevel: "Débutant — Juz Amma",
        administrativeNotes: "Nouvelle inscription récente du mois en cours.",
        discountAmount: 0,
        needsBoarding: true,
        isArchived: false,
        isDemo: true,
      },
      {
        matricule: "ALH-2026-0006",
        firstName: "Nafissatou",
        lastName: "Kora",
        gender: "F",
        birthDate: "2005-05-19",
        birthPlace: "Djougou",
        nationality: "Béninoise",
        address: "Quartier Taïfa, Djougou",
        phone: "+229 01 97 99 11 06",
        guardianName: "Bachirou Kora",
        guardianRelation: "Père",
        guardianPhone: "+229 01 97 88 77 66",
        guardianProfession: "Transporteur",
        guardianAddress: "Quartier Taïfa, Djougou",
        emergencyContactName: "Bachirou Kora",
        emergencyContactPhone: "+229 01 97 88 77 66",
        formationId: fCoif.id,
        classGroupId: insertedClasses[5].id,
        enrollmentDate: `${currentMonth}-04`,
        academicYear: "2025-2026",
        isReinscription: false,
        status: "ACTIF",
        previousSchooling: "CEP + Apprentissage initial",
        quranLevel: "2 Hizb — Tajwid de base",
        administrativeNotes: "Inscription récente — 1ère tranche partielle réglée.",
        discountAmount: 0,
        needsBoarding: false,
        isArchived: false,
        isDemo: true,
      },
      {
        matricule: "ALH-2025-0048",
        firstName: "Ridwane",
        lastName: "Séidou",
        gender: "M",
        birthDate: "2003-09-10",
        birthPlace: "Kopargo",
        nationality: "Béninoise",
        address: "Kopargo Centre",
        phone: "+229 01 96 02 03 04",
        guardianName: "Alassane Séidou",
        guardianRelation: "Père",
        guardianPhone: "+229 01 96 00 11 22",
        guardianProfession: "Artisan",
        guardianAddress: "Kopargo",
        emergencyContactName: "Alassane Séidou",
        emergencyContactPhone: "+229 01 96 00 11 22",
        formationId: fSolar.id,
        classGroupId: null,
        enrollmentDate: "2024-10-01",
        academicYear: "2024-2025",
        isReinscription: false,
        status: "DIPLOME",
        previousSchooling: "BEPC",
        quranLevel: "15 Hizb validés",
        administrativeNotes: "Ancien apprenant diplômé avec Mention Très Bien — Installé à son compte.",
        discountAmount: 0,
        needsBoarding: false,
        isArchived: false,
        isDemo: true,
      },
    ])
    .returning();

  // Paiements [DÉMO] réalistes (complets, partiels, tranches, impayés)
  await db.insert(payments).values([
    {
      receiptNumber: "REC-ALH-2026-0001",
      learnerId: insertedLearners[0].id,
      paymentType: "INSCRIPTION",
      amount: 5000,
      paymentMethod: "ESPECES",
      paymentDate: "2025-10-02",
      notes: "Frais d'inscription payés à l'entrée",
      recordedBy: "M. Abdoulaye Bio",
      isDemo: true,
    },
    {
      receiptNumber: "REC-ALH-2026-0002",
      learnerId: insertedLearners[0].id,
      paymentType: "TRANCHE_1",
      amount: 120000,
      paymentMethod: "MOBILE_MONEY",
      paymentDate: "2025-10-02",
      reference: "MTN-MOMO-8849201",
      notes: "Règlement intégral 1ère tranche",
      recordedBy: "M. Abdoulaye Bio",
      isDemo: true,
    },
    {
      receiptNumber: "REC-ALH-2026-0003",
      learnerId: insertedLearners[0].id,
      paymentType: "TRANCHE_2",
      amount: 120000,
      paymentMethod: "MOBILE_MONEY",
      paymentDate: "2026-01-12",
      reference: "MTN-MOMO-9921044",
      notes: "Règlement 2ème tranche",
      recordedBy: "M. Abdoulaye Bio",
      isDemo: true,
    },
    {
      receiptNumber: "REC-ALH-2026-0004",
      learnerId: insertedLearners[1].id,
      paymentType: "INSCRIPTION",
      amount: 5000,
      paymentMethod: "ESPECES",
      paymentDate: "2025-10-05",
      recordedBy: "M. Abdoulaye Bio",
      isDemo: true,
    },
    {
      receiptNumber: "REC-ALH-2026-0005",
      learnerId: insertedLearners[1].id,
      paymentType: "TRANCHE_1",
      amount: 120000,
      paymentMethod: "ESPECES",
      paymentDate: "2025-10-05",
      recordedBy: "M. Abdoulaye Bio",
      isDemo: true,
    },
    {
      receiptNumber: "REC-ALH-2026-0006",
      learnerId: insertedLearners[2].id,
      paymentType: "INSCRIPTION",
      amount: 5000,
      paymentMethod: "ESPECES",
      paymentDate: "2025-10-10",
      recordedBy: "M. Abdoulaye Bio",
      isDemo: true,
    },
    {
      receiptNumber: "REC-ALH-2026-0007",
      learnerId: insertedLearners[2].id,
      paymentType: "TRANCHE_1",
      amount: 80000,
      paymentMethod: "ESPECES",
      paymentDate: "2025-10-10",
      notes: "Acompte partiel sur 1ère tranche (reste 40 000 FCFA sur T1)",
      recordedBy: "M. Abdoulaye Bio",
      isDemo: true,
    },
    {
      receiptNumber: "REC-ALH-2026-0008",
      learnerId: insertedLearners[3].id,
      paymentType: "INSCRIPTION",
      amount: 5000,
      paymentMethod: "VIREMENT",
      paymentDate: "2025-10-14",
      recordedBy: "M. Abdoulaye Bio",
      isDemo: true,
    },
    {
      receiptNumber: "REC-ALH-2026-0009",
      learnerId: insertedLearners[3].id,
      paymentType: "SCOLARITE_GLOBALE",
      amount: 350000,
      paymentMethod: "VIREMENT",
      paymentDate: "2025-10-14",
      reference: "BOA-BJ-2025-7741",
      notes: "Paiement annuel complet soldé",
      recordedBy: "M. Abdoulaye Bio",
      isDemo: true,
    },
    {
      receiptNumber: "REC-ALH-2026-0010",
      learnerId: insertedLearners[4].id,
      paymentType: "INSCRIPTION",
      amount: 5000,
      paymentMethod: "ESPECES",
      paymentDate: today,
      recordedBy: "M. Abdoulaye Bio",
      isDemo: true,
    },
    {
      receiptNumber: "REC-ALH-2026-0011",
      learnerId: insertedLearners[5].id,
      paymentType: "INSCRIPTION",
      amount: 5000,
      paymentMethod: "MOBILE_MONEY",
      paymentDate: today,
      reference: "MOOV-551822",
      recordedBy: "M. Abdoulaye Bio",
      isDemo: true,
    },
    {
      receiptNumber: "REC-ALH-2026-0012",
      learnerId: insertedLearners[5].id,
      paymentType: "TRANCHE_1",
      amount: 60000,
      paymentMethod: "MOBILE_MONEY",
      paymentDate: today,
      reference: "MOOV-551823",
      notes: "Versement partiel moitié 1ère tranche",
      recordedBy: "M. Abdoulaye Bio",
      isDemo: true,
    },
  ]);

  // Autres Recettes & Dépenses [DÉMO]
  await db.insert(financialTransactions).values([
    {
      reference: "FIN-2026-0001",
      type: "RECETTE",
      category: "VENTE_ATELIER",
      label: "Vente de 150 pains de savon au karité produits par l'atelier Savonnerie",
      amount: 75000,
      transactionDate: `${currentMonth}-03`,
      paymentMethod: "ESPECES",
      beneficiaryOrPayer: "Coopérative Marché Central Djougou",
      recordedBy: "M. Abdoulaye Bio",
      isDemo: true,
    },
    {
      reference: "FIN-2026-0002",
      type: "DEPENSE",
      category: "RESTAURATION",
      label: "Approvisionnement vivres internat (sacs de riz, maïs, huile, condiments)",
      amount: 185000,
      transactionDate: `${currentMonth}-04`,
      paymentMethod: "ESPECES",
      beneficiaryOrPayer: "Établissement Al-Baraka Vivres Djougou",
      recordedBy: "M. Abdoulaye Bio",
      isDemo: true,
    },
    {
      reference: "FIN-2026-0003",
      type: "DEPENSE",
      category: "EQUIPEMENT",
      label: "Achat de rouleaux de câbles solaires 6mm² et connecteurs MC4 pour TP",
      amount: 65000,
      transactionDate: `${currentMonth}-05`,
      paymentMethod: "MOBILE_MONEY",
      beneficiaryOrPayer: "Quincaillerie Moderne Donga",
      recordedBy: "M. Abdoulaye Bio",
      isDemo: true,
    },
    {
      reference: "FIN-2026-0004",
      type: "DEPENSE",
      category: "ELECTRICITE_EAU",
      label: "Règlement facture SONEB eau potable du centre",
      amount: 28500,
      transactionDate: today,
      paymentMethod: "MOBILE_MONEY",
      beneficiaryOrPayer: "SONEB Djougou",
      recordedBy: "M. Abdoulaye Bio",
      isDemo: true,
    },
  ]);

  // Évaluations pédagogiques [DÉMO]
  await db.insert(evaluations).values([
    {
      learnerId: insertedLearners[0].id,
      formationId: fInfo.id,
      classGroupId: insertedClasses[1].id,
      title: "Projet Montage Vidéo Documentaire & Habillage Graphique",
      category: "METIER",
      score: 17.5,
      maxScore: 20,
      appreciation: "Très grande maîtrise du cadrage et du rythme de montage.",
      evaluationDate: `${currentMonth}-03`,
      recordedBy: "Oustaz Souleymane Kora",
      isDemo: true,
    },
    {
      learnerId: insertedLearners[0].id,
      formationId: fInfo.id,
      classGroupId: insertedClasses[1].id,
      title: "Récitation Tajwid — Sourate Al-Mulk à Al-Mursalat",
      category: "QURAN",
      score: 16,
      maxScore: 20,
      appreciation: "Règles d'Idgham et Madd bien respectées.",
      evaluationDate: `${currentMonth}-04`,
      recordedBy: "Oustaz Mahmoud Alassane",
      isDemo: true,
    },
    {
      learnerId: insertedLearners[1].id,
      formationId: fCouture.id,
      classGroupId: insertedClasses[0].id,
      title: "Coupe et assemblage complet ensemble dame + Devis Excel",
      category: "METIER",
      score: 18,
      maxScore: 20,
      appreciation: "Finitions remarquables et calcul précis du métrage sur tableur.",
      evaluationDate: `${currentMonth}-04`,
      recordedBy: "Halimatou Baparapé",
      isDemo: true,
    },
    {
      learnerId: insertedLearners[2].id,
      formationId: fSolar.id,
      classGroupId: insertedClasses[2].id,
      title: "Dimensionnement et câblage kit solaire autonome 1.5 kVA",
      category: "METIER",
      score: 15,
      maxScore: 20,
      appreciation: "Bon respect des polarités et protections DC/AC.",
      evaluationDate: `${currentMonth}-05`,
      recordedBy: "Mouhamadou Sabi",
      isDemo: true,
    },
  ]);

  // Présences Apprenants [DÉMO]
  await db.insert(learnerAttendance).values([
    {
      learnerId: insertedLearners[0].id,
      formationId: fInfo.id,
      classGroupId: insertedClasses[1].id,
      date: today,
      status: "PRESENT",
      minutesLate: 0,
      isJustified: false,
      recordedBy: "Oustaz Souleymane Kora",
      isDemo: true,
    },
    {
      learnerId: insertedLearners[1].id,
      formationId: fCouture.id,
      classGroupId: insertedClasses[0].id,
      date: today,
      status: "PRESENT",
      minutesLate: 0,
      isJustified: false,
      recordedBy: "Halimatou Baparapé",
      isDemo: true,
    },
    {
      learnerId: insertedLearners[2].id,
      formationId: fSolar.id,
      classGroupId: insertedClasses[2].id,
      date: today,
      status: "RETARD",
      minutesLate: 15,
      isJustified: true,
      justification: "Consultation infirmerie matinale",
      recordedBy: "Mouhamadou Sabi",
      isDemo: true,
    },
    {
      learnerId: insertedLearners[3].id,
      formationId: fSavon.id,
      classGroupId: insertedClasses[3].id,
      date: today,
      status: "PRESENT",
      minutesLate: 0,
      isJustified: false,
      recordedBy: "Halimatou Baparapé",
      isDemo: true,
    },
    {
      learnerId: insertedLearners[4].id,
      formationId: fAgro.id,
      classGroupId: insertedClasses[4].id,
      date: today,
      status: "ABSENT",
      minutesLate: 0,
      isJustified: false,
      justification: "Absence non encore justifiée par le tuteur",
      recordedBy: "Rachidatou Yarou",
      isDemo: true,
    },
    {
      learnerId: insertedLearners[5].id,
      formationId: fCoif.id,
      classGroupId: insertedClasses[5].id,
      date: today,
      status: "PRESENT",
      minutesLate: 0,
      isJustified: false,
      recordedBy: "Rachidatou Yarou",
      isDemo: true,
    },
  ]);

  // Présences Personnel [DÉMO]
  if (defaultTeacherId) {
    await db.insert(staffAttendance).values([
      {
        staffId: defaultTeacherId,
        date: today,
        status: "PRESENT",
        arrivalTime: "07:20",
        activitySummary: "Supervision Hifz matinal puis TP Cadrage & Montage vidéo.",
        recordedBy: "Cheikh Ibrahim Al-Hashim",
        isDemo: true,
      },
    ]);
  }

  // Hébergement : Chambres, Attributions, Mouvements, Repas & Signalements [DÉMO]
  const insertedRooms = await db
    .insert(dormRooms)
    .values([
      {
        roomNumber: "CH-GAR-01",
        building: "Pavillon Al-Firdaws (Garçons)",
        gender: "M",
        capacity: 6,
        status: "DISPONIBLE",
        equipmentNotes: "3 lits superposés métalliques, 6 moustiquaires imprégnées, 2 ventilateurs plafonniers, casiers individuels.",
        isDemo: true,
      },
      {
        roomNumber: "CH-GAR-02",
        building: "Pavillon Al-Firdaws (Garçons)",
        gender: "M",
        capacity: 6,
        status: "DISPONIBLE",
        equipmentNotes: "3 lits superposés, éclairage solaire autonome, armoires métalliques.",
        isDemo: true,
      },
      {
        roomNumber: "CH-FIL-01",
        building: "Pavillon Khadija (Filles)",
        gender: "F",
        capacity: 6,
        status: "DISPONIBLE",
        equipmentNotes: "3 lits superposés, sanitaires internes, moustiquaires, éclairage secours.",
        isDemo: true,
      },
    ])
    .returning();

  await db.insert(roomAssignments).values([
    {
      roomId: insertedRooms[0].id,
      learnerId: insertedLearners[0].id,
      bedNumber: "Lit 1A",
      startDate: "2025-10-02",
      isActive: true,
      notes: "Chef de chambre Pavillon Garçons 01",
      assignedBy: "Mme Aïchatou Zato",
      isDemo: true,
    },
    {
      roomId: insertedRooms[0].id,
      learnerId: insertedLearners[2].id,
      bedNumber: "Lit 1B",
      startDate: "2025-10-10",
      isActive: true,
      assignedBy: "Mme Aïchatou Zato",
      isDemo: true,
    },
    {
      roomId: insertedRooms[0].id,
      learnerId: insertedLearners[4].id,
      bedNumber: "Lit 2A",
      startDate: `${currentMonth}-02`,
      isActive: true,
      assignedBy: "Mme Aïchatou Zato",
      isDemo: true,
    },
    {
      roomId: insertedRooms[2].id,
      learnerId: insertedLearners[1].id,
      bedNumber: "Lit 1A",
      startDate: "2025-10-05",
      isActive: true,
      notes: "Responsable propreté Pavillon Khadija",
      assignedBy: "Mme Aïchatou Zato",
      isDemo: true,
    },
  ]);

  await db.insert(boardingMovements).values([
    {
      learnerId: insertedLearners[0].id,
      movementType: "SORTIE",
      movementDate: today,
      movementTime: "16:45",
      destinationOrOrigin: "Pharmacie Zountori Djougou",
      reason: "Achat lunettes et fournitures personnelles",
      authorizedBy: "Mme Aïchatou Zato",
      returnedAt: "17:50",
      isDemo: true,
    },
  ]);

  await db.insert(mealLogs).values([
    {
      mealDate: today,
      mealType: "PETIT_DEJEUNER",
      menu: "Bouillie de mil enrichie + pain local & beignets de haricot",
      servingsCount: 34,
      costEstimate: 14500,
      observations: "Service ponctuel à 06h45 avant le cours de Quran.",
      recordedBy: "Mme Aïchatou Zato",
      isDemo: true,
    },
    {
      mealDate: today,
      mealType: "DEJEUNER",
      menu: "Riz au gras + poisson braisé et légumes frais du jardin maraîcher",
      servingsCount: 48,
      costEstimate: 32000,
      observations: "Légumes fournis par la filière Élevage & Maraîchage.",
      recordedBy: "Mme Aïchatou Zato",
      isDemo: true,
    },
  ]);

  await db.insert(boardingIssues).values([
    {
      roomId: insertedRooms[0].id,
      title: "Remplacement d'un régulateur de ventilateur plafonnier",
      description: "Le variateur mural de la chambre CH-GAR-01 grésille en vitesse 3.",
      priority: "MOYENNE",
      status: "EN_COURS",
      reportedBy: "Abdoul-Malik Ouorou",
      resolutionNotes: "Confié au formateur de l'atelier Électricité & Solaire.",
      isDemo: true,
    },
  ]);

  // Documents Administratifs [DÉMO]
  await db.insert(administrativeDocuments).values([
    {
      documentNumber: "DOC-ALH-2026-0001",
      documentType: "ATTESTATION_INSCRIPTION",
      learnerId: insertedLearners[0].id,
      title: "Attestation d'Inscription Régulière 2025-2026",
      issueDate: "2025-10-03",
      notes: "Délivrée pour le dossier familial.",
      isArchived: false,
      issuedBy: "Mme Aïchatou Zato",
      isDemo: true,
    },
    {
      documentNumber: "DOC-ALH-2025-0089",
      documentType: "CERTIFICAT_FIN_FORMATION",
      learnerId: insertedLearners[6].id,
      title: "Certificat de Fin de Formation — Installation électrique et plaque solaire",
      issueDate: "2025-08-30",
      mention: "Très Bien",
      notes: "Formation métier + apprentissage coranique validés avec brio.",
      isArchived: true,
      issuedBy: "Cheikh Ibrahim Al-Hashim",
      isDemo: true,
    },
  ]);

  // Équipements & Réparations [DÉMO]
  const insertedEquipments = await db
    .insert(equipments)
    .values([
      {
        inventoryCode: "EQP-INF-001",
        name: "Ordinateurs Portables Dell Latitude Core i7 (16 Go RAM)",
        category: "INFORMATIQUE",
        formationId: fInfo.id,
        totalQuantity: 15,
        availableQuantity: 14,
        damagedQuantity: 1,
        condition: "BON_ETAT",
        location: "Labo Numérique Al-Khawarizmi",
        acquisitionDate: "2025-08-15",
        unitValue: 280000,
        notes: "Utilisés pour le montage vidéo, graphisme et bureautique transversale.",
        isDemo: true,
      },
      {
        inventoryCode: "EQP-AV-002",
        name: "Kit Caméras Sony 4K + Trépieds + Micros Cravate HF",
        category: "INFORMATIQUE",
        formationId: fInfo.id,
        totalQuantity: 4,
        availableQuantity: 4,
        damagedQuantity: 0,
        condition: "NEUF",
        location: "Studio Audiovisuel",
        acquisitionDate: "2025-09-01",
        unitValue: 450000,
        isDemo: true,
      },
      {
        inventoryCode: "EQP-COU-003",
        name: "Machines à coudre industrielles et surjeteuses Singer",
        category: "MACHINES_OUTILS",
        formationId: fCouture.id,
        totalQuantity: 18,
        availableQuantity: 17,
        damagedQuantity: 1,
        condition: "BON_ETAT",
        location: "Atelier Couture 1",
        acquisitionDate: "2024-10-10",
        unitValue: 165000,
        isDemo: true,
      },
      {
        inventoryCode: "EQP-SOL-004",
        name: "Bancs didactiques Panneaux Solaires 350W + Onduleurs Hybrides",
        category: "SOLAIRE_ELECTRIQUE",
        formationId: fSolar.id,
        totalQuantity: 6,
        availableQuantity: 6,
        damagedQuantity: 0,
        condition: "NEUF",
        location: "Atelier Électrotechnique",
        acquisitionDate: "2025-09-20",
        unitValue: 320000,
        isDemo: true,
      },
      {
        inventoryCode: "EQP-PED-005",
        name: "Mushafs Al-Quran Tajwid couleur & Tableaux pédagogiques",
        category: "PEDAGOGIQUE",
        formationId: null,
        totalQuantity: 120,
        availableQuantity: 120,
        damagedQuantity: 0,
        condition: "BON_ETAT",
        location: "Salle Principale de Récitation Coranique",
        acquisitionDate: "2024-09-01",
        unitValue: 4500,
        isDemo: true,
      },
    ])
    .returning();

  await db.insert(equipmentIncidents).values([
    {
      equipmentId: insertedEquipments[0].id,
      incidentDate: `${currentMonth}-02`,
      incidentType: "PANNE",
      quantityAffected: 1,
      description: "Chargeur secteur 65W hors service et batterie à calibrer sur poste #09.",
      repairCost: 15000,
      status: "EN_REPARATION",
      reportedBy: "Oustaz Souleymane Kora",
      isDemo: true,
    },
    {
      equipmentId: insertedEquipments[2].id,
      incidentDate: `${currentMonth}-04`,
      incidentType: "MAINTENANCE",
      quantityAffected: 1,
      description: "Réglage du crochet rotatif et vidange huile sur machine #14.",
      repairCost: 5000,
      status: "SIGNALE",
      reportedBy: "Halimatou Baparapé",
      isDemo: true,
    },
  ]);

  // Annonces & Communication [DÉMO]
  await db.insert(announcements).values([
    {
      title: "Échéance de règlement de la 2ème tranche de scolarité",
      content:
        "La Direction d'AL-HASHIM rappelle aux parents et tuteurs que le règlement de la deuxième tranche (120 000 FCFA) est ouvert à la comptabilité tous les jours ouvrables de 08h00 à 17h00. Un reçu officiel PDF est délivré immédiatement.",
      category: "ALERTE_PAIEMENT",
      targetAudience: "PARENTS_TUTEURS",
      isPinned: true,
      publishedBy: "Cheikh Ibrahim Al-Hashim",
      isDemo: true,
    },
    {
      title: "Concours interne de Mémorisation du Quran et Exposition des Métiers",
      content:
        "Tous les enseignants et apprenants sont conviés à préparer les réalisations pratiques des 6 filières (Couture, Savonnerie, Multimédia, Solaire, Élevage/Maraîchage et Coiffure) pour la journée portes ouvertes à Djougou.",
      category: "INFO_APPRENANTS",
      targetAudience: "TOUS",
      isPinned: true,
      publishedBy: "Mme Aïchatou Zato",
      isDemo: true,
    },
  ]);
}

export async function purgeAllDemoData(): Promise<void> {
  // Suppression dans l'ordre des clés étrangères de tous les enregistrements marqués isDemo = true
  await db.delete(equipmentIncidents).where(eq(equipmentIncidents.isDemo, true));
  await db.delete(equipments).where(eq(equipments.isDemo, true));
  await db.delete(boardingIssues).where(eq(boardingIssues.isDemo, true));
  await db.delete(mealLogs).where(eq(mealLogs.isDemo, true));
  await db.delete(boardingMovements).where(eq(boardingMovements.isDemo, true));
  await db.delete(roomAssignments).where(eq(roomAssignments.isDemo, true));
  await db.delete(dormRooms).where(eq(dormRooms.isDemo, true));
  await db
    .delete(administrativeDocuments)
    .where(eq(administrativeDocuments.isDemo, true));
  await db.delete(announcements).where(eq(announcements.isDemo, true));
  await db.delete(learnerAttendance).where(eq(learnerAttendance.isDemo, true));
  await db.delete(evaluations).where(eq(evaluations.isDemo, true));
  await db.delete(payments).where(eq(payments.isDemo, true));
  await db
    .delete(financialTransactions)
    .where(eq(financialTransactions.isDemo, true));
  await db.delete(learners).where(eq(learners.isDemo, true));
  await db.delete(classGroups).where(eq(classGroups.isDemo, true));
  await db.delete(staffAttendance).where(eq(staffAttendance.isDemo, true));
  await db.delete(staff).where(eq(staff.isDemo, true));
}
