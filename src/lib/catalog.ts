import type { formations } from "@/db/schema";

type TeachingTeam = Record<"refTeacher" | "coutureTeacher" | "solarTeacher" | "agroHairTeacher", { id: number }>;

// Only the curriculum and standard tariffs are common to all installations.
export function catalog(team?: TeachingTeam): (typeof formations.$inferInsert)[] {
  return [
    {
      code: "FORM-COUT-INF",
      name: "Couture + informatique",
      description:
        "Formation complète en coupe, couture dame/homme, broderie moderne couplée à la bureautique et gestion numérique d'atelier.",
      quranProgram:
        "Tajwid appliqué, mémorisation progressive du Saint Quran et éthique professionnelle islamique",
      durationMonths: 12,
      annualFee: 350000,
      leadTeacherId: team?.coutureTeacher.id,
      capacity: 30,
      syllabus:
        "Module 1: Quran & Tajwid quotidien | Module 2: Prise de mesures, patronage & coupe | Module 3: Assemblage, finitions & machines industrielles | Module 4: Informatique bureautique (Word, Excel, Catalogue digital)",
      progressPercent: team ? 62 : 0,
      isActive: true,
      isDemo: false,
    },
    {
      code: "FORM-SAV-INF",
      name: "Savonnerie + informatique",
      description:
        "Fabrication de savons solides, liquides, cosmétiques naturels, conditionnement commercial et gestion informatisée des stocks.",
      quranProgram:
        "Tajwid appliqué, mémorisation du Saint Quran et règles du commerce licite (Fiqh Al-Mouamalat)",
      durationMonths: 12,
      annualFee: 350000,
      leadTeacherId: team?.coutureTeacher.id,
      capacity: 25,
      syllabus:
        "Module 1: Quran & Éducation islamique | Module 2: Saponification à froid et à chaud, dosage sécurisé | Module 3: Savons antiseptiques, karité & détergents | Module 4: Étiquetage, Excel de gestion des coûts & facturation",
      progressPercent: team ? 55 : 0,
      isActive: true,
      isDemo: false,
    },
    {
      code: "FORM-INF-AV",
      name: "Informatique + graphisme + cadrage et montage vidéo",
      description:
        "Maîtrise de l'outil informatique, design graphique professionnel, prise de vue caméra/drone et post-production vidéo.",
      quranProgram:
        "Mémorisation du Saint Quran, Tajwid, récitation enregistrée et déontologie des médias",
      durationMonths: 12,
      annualFee: 350000,
      leadTeacherId: team?.refTeacher.id,
      capacity: 25,
      syllabus:
        "Module 1: Quran & Tajwid | Module 2: Maintenance PC, Bureautique avancée & Réseaux | Module 3: Design Graphique (Photoshop, Illustrator, Supports print) | Module 4: Cadrage, éclairage, prise de son & Montage vidéo (Premiere/DaVinci)",
      progressPercent: team ? 68 : 0,
      isActive: true,
      isDemo: false,
    },
    {
      code: "FORM-ELEC-SOL",
      name: "Installation électrique et plaque solaire",
      description:
        "Électricité bâtiment normes NFC, dimensionnement photovoltaïque, installation et maintenance de systèmes solaires autonomes.",
      quranProgram:
        "Apprentissage du Saint Quran, Tajwid quotidien et responsabilité citoyenne",
      durationMonths: 12,
      annualFee: 350000,
      leadTeacherId: team?.solarTeacher.id,
      capacity: 25,
      syllabus:
        "Module 1: Quran & Tajwid | Module 2: Schémas électriques, câblage domestique & sécurité | Module 3: Dimensionnement panneaux solaires, régulateurs, onduleurs & batteries | Module 4: Dépannage et devis informatisé",
      progressPercent: team ? 60 : 0,
      isActive: true,
      isDemo: false,
    },
    {
      code: "FORM-AGRO-INF",
      name: "Élevage et maraîchage + informatique",
      description:
        "Production maraîchère biologique irriguée, aviculture/embouche ovine et suivi technico-économique sur tableur informatique.",
      quranProgram:
        "Apprentissage du Saint Quran, Tajwid et préservation de la terre en Islam",
      durationMonths: 12,
      annualFee: 350000,
      leadTeacherId: team?.agroHairTeacher.id,
      capacity: 30,
      syllabus:
        "Module 1: Quran & Tajwid | Module 2: Pépinières, compostage, irrigation goutte-à-goutte & maraîchage | Module 3: Aviculture locale/moderne, prophylaxie & alimentation | Module 4: Informatique de gestion d'exploitation agricole",
      progressPercent: team ? 50 : 0,
      isActive: true,
      isDemo: false,
    },
    {
      code: "FORM-COIF-INF",
      name: "Coiffure + informatique",
      description:
        "Coiffure professionnelle, tresses, soins capillaires, gestion d'un salon moderne et communication digitale sur ordinateur.",
      quranProgram:
        "Apprentissage du Saint Quran, Tajwid et bienséance islamique",
      durationMonths: 12,
      annualFee: 350000,
      leadTeacherId: team?.agroHairTeacher.id,
      capacity: 25,
      syllabus:
        "Module 1: Quran & Tajwid | Module 2: Hygiène, soins capillaires & techniques de coiffage | Module 3: Tresses modernes, coiffures cérémonies & gestion clientèle | Module 4: Bureautique, caisse numérique & vitrine digitale",
      progressPercent: team ? 58 : 0,
      isActive: true,
      isDemo: false,
    },
  ];
}
