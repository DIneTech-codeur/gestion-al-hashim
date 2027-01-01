export const SUBJECTS = [
  { name: "Langue arabe", ar: "اللغة العربية" },
  { name: "Anglais", ar: "اللغة الإنجليزية" },
  { name: "Français", ar: "اللغة الفرنسية" },
  { name: "Coran", ar: "القرآن الكريم" },
  { name: "Tajwid", ar: "التجويد" },
  { name: "Al Hadith", ar: "الحديث" },
  { name: "Éducation islamique", ar: "التربية الإسلامية" },
  { name: "Métiers", ar: "المهن" },
  { name: "Conduite", ar: "السلوك" },
];
// Numéros de la colonne, comme sur le bulletin du centre.
export const GROUPS = [3, 1, 1, 2, 1, 1];

export const fr = (n: number) => n.toLocaleString("fr-FR", { maximumFractionDigits: 2 });

// Résultat du semestre : null tant qu'il manque une note.
export function summary(rows: { subject: string; mark: number }[]) {
  const marks = SUBJECTS.map((s) => rows.find((r) => r.subject === s.name)?.mark);
  if (marks.some((m) => m === undefined)) return null;
  const total = (marks as number[]).reduce((a, b) => a + b, 0);
  const max = SUBJECTS.length * 20;
  const percent = (total / max) * 100;
  const [mention, mentionAr] =
    percent >= 90 ? ["Excellent", "ممتاز"] :
    percent >= 80 ? ["Très bien", "جيد جدا"] :
    percent >= 70 ? ["Bien", "جيد"] :
    percent >= 60 ? ["Assez bien", "مستحسن"] :
    percent >= 50 ? ["Passable", "مقبول"] : ["Insuffisant", "ضعيف"];
  return { total, max, percent, mention, mentionAr, admis: total >= max / 2 };
}
