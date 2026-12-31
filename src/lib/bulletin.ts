import { jsPDF } from "jspdf";
import { LOGO } from "./logo";
import type { BootstrapPayload, Learner } from "./types";

export interface QuranRow { id: number; date: string; type: string; surah: string; verses: string; hizb: number | null; mention: string }

export function generateBulletin(data: BootstrapPayload, l: Learner, quran: QuranRow[], from: string, to: string) {
  const inside = (d: string) => d >= from && d <= to;
  const notes = data.evaluations.filter((e) => e.learnerId === l.id && inside(e.evaluationDate));
  const presences = data.learnerAttendance.filter((a) => a.learnerId === l.id && inside(a.date));
  const lines = quran.filter((q) => inside(q.date));
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  let y = 46;
  const line = (t: string, bold = false, size = 10) => {
    doc.setFont("helvetica", bold ? "bold" : "normal");
    doc.setFontSize(size);
    for (const part of doc.splitTextToSize(t, 180) as string[]) {
      if (y > 280) { doc.addPage(); y = 20; }
      doc.text(part, 15, y);
      y += size * 0.55;
    }
  };
  const title = (t: string) => { y += 4; line(t, true, 12); doc.setDrawColor(212, 160, 23); doc.line(15, y - 4, 195, y - 4); y += 1; };
  const fr = (d: string) => d.split("-").reverse().join("/");

  doc.addImage(LOGO, "JPEG", 15, 10, 25, 25);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.text("CENTRE AL HASHIM", 115, 18, { align: "center" });
  doc.setFontSize(11);
  doc.text(`BULLETIN - Année ${data.settings.academicYear}`, 115, 26, { align: "center" });
  doc.setFont("helvetica", "normal");
  doc.text(`Période du ${fr(from)} au ${fr(to)}`, 115, 33, { align: "center" });

  line(`${l.lastName.toUpperCase()} ${l.firstName}  -  ${l.matricule}`, true, 12);
  line(data.formations.find((f) => f.id === l.formationId)?.name || "");

  title("Évaluations");
  if (!notes.length) line("Aucune note sur la période.");
  notes.forEach((e) => line(`${e.title} (${e.category}) : ${e.score}/${e.maxScore}${e.appreciation ? " - " + e.appreciation : ""}`));
  const scored = notes.filter((e) => e.maxScore > 0);
  if (scored.length) line(`Moyenne : ${(scored.reduce((s, e) => s + (e.score / e.maxScore) * 20, 0) / scored.length).toFixed(2)} / 20`, true);

  title("Suivi du Coran");
  if (!lines.length) line("Aucun suivi sur la période.");
  else line(`Hizb travaillés (nouveaux) : ${new Set(lines.filter((q) => q.type === "NOUVEAU" && q.hizb).map((q) => q.hizb)).size}`, true);
  lines.forEach((q) => line(`${fr(q.date)} - ${q.type === "REVISION" ? "Révision" : "Nouveau"} - ${q.surah} ${q.verses}${q.hizb ? " (hizb " + q.hizb + ")" : ""} : ${q.mention}`));

  title("Assiduité");
  const count = (s: string) => presences.filter((a) => a.status === s).length;
  line(`Présences : ${count("PRESENT")}   Retards : ${count("RETARD")}   Absences : ${count("ABSENT")}`);

  y += 12;
  line("Observations :");
  y += 18;
  line(`Le Directeur : ${data.settings.directorName}                                        Le parent :`);
  doc.save(`Bulletin_${l.matricule}.pdf`);
}
