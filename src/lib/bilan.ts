import { jsPDF } from "jspdf";
import type { BootstrapPayload, Learner } from "./types";

export interface NoteRow { id: number; date: string; category: string; content: string; visibleToParent: boolean; recordedBy: string }
export const CATEGORIES: Record<string, string> = { MALADIE: "Maladie", MANQUEMENT: "Manquement", PROGRES: "Progrès", REMARQUE: "Remarque" };
export const frDate = (d: string) => d.split("-").reverse().join("/");

export function generateBilan(data: BootstrapPayload, l: Learner, notes: NoteRow[], opts: { finances: boolean; internal: boolean }) {
  const from = `${data.settings.academicYear.slice(0, 4)}-09-01`;
  const att = data.learnerAttendance.filter((a) => a.learnerId === l.id && a.date >= from);
  const count = (s: string) => att.filter((a) => a.status === s).length;
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  let y = 20;
  const line = (t: string, bold = false, size = 10) => {
    doc.setFont("helvetica", bold ? "bold" : "normal");
    doc.setFontSize(size);
    for (const part of doc.splitTextToSize(t, 180) as string[]) {
      if (y > 280) { doc.addPage(); y = 20; }
      doc.text(part, 15, y);
      y += size * 0.55;
    }
  };
  line(data.settings.centerName, true, 13);
  line(`Bilan annuel ${data.settings.academicYear}`, true, 12);
  y += 3;
  line(`${l.lastName.toUpperCase()} ${l.firstName} - ${l.matricule}`, true);
  line(`Parent : ${l.guardianName} (${l.guardianPhone})`);
  y += 4;
  line("Présences", true, 11);
  line(`${count("PRESENT")} présence(s), ${count("RETARD")} retard(s), ${count("ABSENT")} absence(s)`);
  if (opts.finances) {
    const pays = data.payments.filter((p) => p.learnerId === l.id && p.paymentDate >= from);
    y += 4;
    line("Paiements", true, 11);
    pays.forEach((p) => line(`${frDate(p.paymentDate)} - ${p.receiptNumber} - ${p.amount} FCFA`));
    line(`Total payé : ${pays.reduce((s, p) => s + p.amount, 0)} FCFA`, true);
  }
  y += 4;
  line("Suivi", true, 11);
  const shown = notes.filter((n) => n.date >= from && (opts.internal || n.visibleToParent));
  if (!shown.length) line("Aucune note.");
  shown.forEach((n) => line(`${frDate(n.date)} - ${CATEGORIES[n.category] || n.category} : ${n.content}`));
  doc.save(`bilan-${l.matricule}.pdf`);
}
