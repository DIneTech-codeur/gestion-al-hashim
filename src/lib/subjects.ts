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

// Résultat calculé sur les matières notées : null s'il n'y en a aucune.
export function summary(rows: { subject: string; mark: number }[]) {
  const marks = SUBJECTS.flatMap((s) => rows.filter((r) => r.subject === s.name).map((r) => r.mark));
  if (!marks.length) return null;
  const total = marks.reduce((a, b) => a + b, 0);
  const max = marks.length * 20;
  const percent = (total / max) * 100;
  const [mention, mentionAr] =
    percent >= 90 ? ["Excellent", "ممتاز"] :
    percent >= 80 ? ["Très bien", "جيد جدا"] :
    percent >= 70 ? ["Bien", "جيد"] :
    percent >= 60 ? ["Assez bien", "مستحسن"] :
    percent >= 50 ? ["Passable", "مقبول"] : ["Insuffisant", "ضعيف"];
  return { count: marks.length, total, max, percent, mention, mentionAr, admis: total >= max / 2 };
}
