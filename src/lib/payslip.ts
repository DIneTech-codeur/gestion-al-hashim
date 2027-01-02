import { jsPDF } from "jspdf";
import { LOGO } from "./logo";
import type { CenterSettings, StaffMember } from "./types";

const NAVY: [number, number, number] = [7, 18, 52];
const GOLD: [number, number, number] = [244, 190, 80];
const money = (n: number) => `${Math.round(n).toLocaleString("fr-FR").replace(/\s/g, " ")} FCFA`;
const fr = (d: string) => d.split("-").reverse().join("/");

export function printPayslip(o: {
  settings: CenterSettings; member: StaffMember; month: string;
  pay: { deduction: number; net: number; lines: { date: string; label: string; amount: number }[] };
  present: number; late: number; absent: number;
}) {
  const { settings, member, month, pay } = o;
  const doc = new jsPDF();
  const period = new Date(`${month}-15T12:00:00Z`).toLocaleDateString("fr-FR", { month: "long", year: "numeric" });
  const text = (t: string, x: number, y: number, size = 10, bold = false, color: [number, number, number] = [30, 41, 59], align: "left" | "right" | "center" = "left") => {
    doc.setFont("helvetica", bold ? "bold" : "normal");
    doc.setFontSize(size);
    doc.setTextColor(...color);
    doc.text(t, x, y, { align });
  };
  const band = (y: number, h: number, color: [number, number, number]) => { doc.setFillColor(...color); doc.rect(12, y, 186, h, "F"); };

  // En-tête
  band(12, 32, NAVY);
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(16, 16, 24, 24, 3, 3, "F");
  doc.addImage(LOGO, "JPEG", 18, 18, 20, 20);
  text(settings.shortName || "AL-HASHIM", 45, 25, 18, true, [255, 255, 255]);
  text(`${settings.city}, ${settings.country} - ${settings.phone}`, 45, 33, 9, false, [220, 225, 235]);
  text("FICHE DE PAIE", 192, 26, 15, true, GOLD, "right");
  text(period.toUpperCase(), 192, 34, 10, true, [255, 255, 255], "right");
  doc.setFillColor(...GOLD);
  doc.rect(12, 44, 186, 1.5, "F");

  // Agent
  band(51, 28, [241, 245, 249]);
  text(`${member.firstName} ${member.lastName}`, 17, 60, 13, true, NAVY);
  text(`Matricule : ${member.staffCode}`, 17, 67);
  const subjects = doc.splitTextToSize(`Fonction : ${member.specialty}`, 110)[0];
  text(subjects, 17, 73);
  text(`Embauché le : ${fr(member.hireDate)}`, 193, 60, 10, false, [30, 41, 59], "right");
  text(`Téléphone : ${member.phone}`, 193, 67, 10, false, [30, 41, 59], "right");

  // Présences
  [["Présences", o.present], ["Retards", o.late], ["Absences", o.absent]].forEach(([label, n], i) => {
    const x = 12 + i * 63;
    doc.setDrawColor(203, 213, 225);
    doc.roundedRect(x, 85, 60, 18, 2, 2);
    text(String(n), x + 30, 93, 14, true, NAVY, "center");
    text(String(label), x + 30, 99, 8, false, [100, 116, 139], "center");
  });

  // Détail
  let y = 112;
  const head = () => {
    band(y, 9, NAVY);
    text("Désignation", 17, y + 6, 10, true, [255, 255, 255]);
    text("Gain", 155, y + 6, 10, true, [255, 255, 255], "right");
    text("Retenue", 193, y + 6, 10, true, [255, 255, 255], "right");
    y += 9;
  };
  const row = (label: string, gain: string, cut: string) => {
    if (y > 250) { doc.addPage(); y = 20; head(); }
    text(doc.splitTextToSize(label, 105)[0], 17, y + 6, 9.5);
    text(gain, 155, y + 6, 9.5, false, [30, 41, 59], "right");
    text(cut, 193, y + 6, 9.5, false, [185, 28, 28], "right");
    doc.setDrawColor(226, 232, 240);
    doc.line(12, y + 9, 198, y + 9);
    y += 9;
  };
  head();
  row("Salaire de base", money(member.salary), "");
  pay.lines.forEach((l) => row(`${fr(l.date)} - ${l.label}`, "", money(l.amount)));

  // Totaux
  if (y > 220) { doc.addPage(); y = 20; }
  band(y + 2, 9, [241, 245, 249]);
  text("Totaux", 17, y + 8, 10, true);
  text(money(member.salary), 155, y + 8, 10, true, [30, 41, 59], "right");
  text(money(pay.deduction), 193, y + 8, 10, true, [185, 28, 28], "right");
  band(y + 16, 16, NAVY);
  text("NET À PAYER", 17, y + 26, 13, true, [255, 255, 255]);
  text(money(pay.net), 193, y + 26.5, 17, true, GOLD, "right");

  // Signatures
  y += 44;
  text(`Fait à ${settings.city}, le ${new Date().toLocaleDateString("fr-FR")}`, 12, y, 9);
  text("La Direction", 30, y + 9, 10, true, NAVY);
  text("L'intéressé(e)", 150, y + 9, 10, true, NAVY);
  doc.setDrawColor(148, 163, 184);
  doc.line(18, y + 32, 75, y + 32);
  doc.line(135, y + 32, 192, y + 32);

  doc.save(`paie-${member.staffCode}-${month}.pdf`);
}
