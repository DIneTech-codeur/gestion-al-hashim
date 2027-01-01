export const SUBJECTS = [
  "Coran", "Hadith", "Fiqh", "Aqida", "Qira'a",
  "Français", "Anglais", "Informatique",
  "Couture", "Coiffure", "Électricité bâtiment", "Savonnerie", "BTP", "Résine époxy", "Conduite", "Sport",
];
export const average = (marks: number[]) => (marks.length ? marks.reduce((a, b) => a + b, 0) / marks.length : null);
export const fr = (n: number) => n.toLocaleString("fr-FR", { maximumFractionDigits: 2 });
