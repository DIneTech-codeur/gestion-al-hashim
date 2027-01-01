// group = numéro de ligne sur le bulletin. Seules les matières notées sont imprimées.
export const SUBJECTS = [
  { group: 1, name: "Coran", ar: "القرآن الكريم" },
  { group: 1, name: "Qira'a", ar: "القراءة" },
  { group: 1, name: "Tajwid", ar: "التجويد" },
  { group: 1, name: "Al Hadith", ar: "الحديث" },
  { group: 1, name: "Fiqh", ar: "الفقه" },
  { group: 1, name: "Aqida", ar: "العقيدة" },
  { group: 2, name: "Français", ar: "اللغة الفرنسية" },
  { group: 2, name: "Anglais", ar: "اللغة الإنجليزية" },
  { group: 3, name: "Informatique", ar: "الإعلام الآلي" },
  { group: 4, name: "Couture", ar: "الخياطة" },
  { group: 4, name: "Coiffure", ar: "الحلاقة" },
  { group: 4, name: "Électricité bâtiment", ar: "كهرباء المباني" },
  { group: 4, name: "Savonnerie", ar: "صناعة الصابون" },
  { group: 4, name: "BTP", ar: "البناء والأشغال العامة" },
  { group: 4, name: "Résine époxy", ar: "راتنج الإيبوكسي" },
  { group: 5, name: "Sport", ar: "الرياضة" },
  { group: 5, name: "Conduite", ar: "السلوك" },
];

export const fr = (n: number) => n.toLocaleString("fr-FR", { maximumFractionDigits: 2 });

export const KINDS = ["I1", "I2", "D1", "D2"] as const;
export type Kind = (typeof KINDS)[number];
export const KIND_LABELS: Record<Kind, string> = { I1: "Interrogation 1", I2: "Interrogation 2", D1: "Devoir 1", D2: "Devoir 2" };

export type Note = { period: number; kind: string; subject: string; mark: number };
export type Line = { subject: string; notes: Partial<Record<Kind, number>>; average: number | null };
export type Rank = { rank: number; of: number; tie: boolean } | null;
export type Trimester = { lines: Line[]; average: number | null; total: number | null; rank: Rank };
export type Report = { periods: Record<number, Trimester>; annual: { average: number | null; rank: Rank } };

const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
const round = (n: number) => Math.round(n * 100 + 1e-7) / 100;

// Moyenne d'une matière : (moyenne des 2 interrogations + devoir 1 + devoir 2) / 3
export function subjectAverage(n: Partial<Record<Kind, number>>) {
  const { I1, I2, D1, D2 } = n;
  if (I1 === undefined || I2 === undefined || D1 === undefined || D2 === undefined) return null;
  return round(((I1 + I2) / 2 + D1 + D2) / 3);
}

// Les matières sont rangées en texte : "Coran|Français".
export const parseSubjects = (text: string | null | undefined) => SUBJECTS.map((s) => s.name).filter((n) => (text || "").split("|").includes(n));

// Matières de l'élève : son choix particulier, sinon celles de sa formation.
export const subjectsOf = (learner: string, formation: string | undefined) => parseSubjects(learner || formation);

export function trimester(rows: Note[], period: number, chosen: string[]): Omit<Trimester, "rank"> {
  const lines = chosen.map((subject) => {
    const notes: Line["notes"] = {};
    for (const r of rows) if (r.subject === subject && r.period === period) notes[r.kind as Kind] = r.mark;
    return { subject, notes, average: subjectAverage(notes) };
  });
  // Tant qu'une note manque : pas de moyenne générale ni de rang.
  const done = lines.length > 0 && lines.every((l) => l.average !== null);
  const values = done ? lines.map((l) => l.average as number) : [];
  return { lines, average: done ? round(mean(values)) : null, total: done ? round(mean(values) * values.length) : null };
}

export function annualAverage(rows: Note[], chosen: string[]) {
  const v = [1, 2, 3].map((p) => trimester(rows, p, chosen).average);
  return v.every((x) => x !== null) ? round(mean(v as number[])) : null;
}

// Classement avec ex æquo : 1er, 2e, 2e, 4e.
export function rankOf(all: (number | null)[], mine: number | null): Rank {
  if (mine === null) return null;
  const v = all.filter((x): x is number => x !== null);
  return { rank: v.filter((x) => x > mine).length + 1, of: v.length, tie: v.filter((x) => x === mine).length > 1 };
}

export const rankText = (r: Rank) => (r ? `${r.rank}${r.rank === 1 ? "er" : "e"}${r.tie ? " ex æquo" : ""} sur ${r.of}` : "-");

export function mention(average: number) {
  const percent = average * 5;
  const [label, ar] =
    percent >= 90 ? ["Excellent", "ممتاز"] :
    percent >= 80 ? ["Très bien", "جيد جدا"] :
    percent >= 70 ? ["Bien", "جيد"] :
    percent >= 60 ? ["Assez bien", "مستحسن"] :
    percent >= 50 ? ["Passable", "مقبول"] : ["Insuffisant", "ضعيف"];
  return { percent, label, ar, admis: average >= 10 };
}
