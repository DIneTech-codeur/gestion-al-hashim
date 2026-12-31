import { jsPDF } from "jspdf";
import QRCode from "qrcode";
import { LOGO } from "./logo";
import type { CenterSettings } from "./types";

export interface CardPerson {
  kind: "APPRENANT" | "PERSONNEL";
  firstName: string;
  lastName: string;
  code: string;
  line: string;
  photo?: string | null;
}

const W = 85.6, H = 54;

// Recadre la photo en 3:4 sans la déformer.
async function portrait(src?: string | null): Promise<string | null> {
  if (!src) return null;
  try {
    const blob = await (await fetch(src)).blob();
    const img = await createImageBitmap(blob);
    const c = document.createElement("canvas");
    c.width = 360; c.height = 480;
    const k = Math.max(360 / img.width, 480 / img.height);
    c.getContext("2d")!.drawImage(img, (360 - img.width * k) / 2, (480 - img.height * k) / 2, img.width * k, img.height * k);
    return c.toDataURL("image/jpeg", 0.9);
  } catch {
    return null;
  }
}

function text(doc: jsPDF, t: string, x: number, y: number, size: number, max: number, bold = false, center = false) {
  doc.setFont("helvetica", bold ? "bold" : "normal");
  let s = size;
  doc.setFontSize(s);
  while (doc.getTextWidth(t) > max && s > 4) doc.setFontSize((s -= 0.25));
  doc.text(t, x, y, { align: center ? "center" : "left" });
}

function band(doc: jsPDF, x: number, y: number, top: number, bottom: number) {
  doc.setFillColor(12, 33, 92);
  doc.rect(x, y, W, top, "F");
  doc.rect(x, y + H - bottom, W, bottom, "F");
  doc.setFillColor(212, 160, 23);
  doc.rect(x, y + top, W, 0.8, "F");
}

function front(doc: jsPDF, x: number, y: number, p: CardPerson, s: CenterSettings, photo: string | null) {
  band(doc, x, y, 14, 6);
  doc.setFillColor(255, 255, 255);
  doc.circle(x + 8, y + 7, 6, "F");
  doc.addImage(LOGO, "JPEG", x + 3.8, y + 2.8, 8.4, 8.4, "logo");
  doc.setTextColor(255, 255, 255);
  text(doc, "CENTRE AL HASHIM", x + 49, y + 6, 11, 66, true, true);
  text(doc, "Atelier d'apprentissage du Quran et des métiers", x + 49, y + 10.5, 6.5, 66, false, true);
  if (photo) doc.addImage(photo, "JPEG", x + 4, y + 18, 21, 28);
  doc.setDrawColor(212, 160, 23);
  doc.setLineWidth(0.5);
  doc.rect(x + 4, y + 18, 21, 28);
  doc.setTextColor(12, 33, 92);
  if (!photo) text(doc, (p.firstName[0] || "") + (p.lastName[0] || ""), x + 14.5, y + 34, 18, 18, true, true);
  text(doc, p.kind === "APPRENANT" ? "CARTE D'APPRENANT" : "CARTE DU PERSONNEL", x + 29, y + 20.5, 7, 52, true);
  text(doc, p.lastName.toUpperCase(), x + 29, y + 27, 12, 52, true);
  text(doc, p.firstName, x + 29, y + 32, 10, 52);
  text(doc, p.line, x + 29, y + 38, 7.5, 52);
  text(doc, "Matricule : " + p.code, x + 29, y + 43, 7.5, 52, true);
  doc.setTextColor(255, 255, 255);
  text(doc, "Année " + s.academicYear, x + W / 2, y + H - 2, 7, 70, true, true);
}

function back(doc: jsPDF, x: number, y: number, p: CardPerson, s: CenterSettings, qr: string) {
  band(doc, x, y, 6, 6);
  doc.setTextColor(255, 255, 255);
  text(doc, "Djougou - Bénin", x + W / 2, y + 4, 7, 70, true, true);
  doc.addImage(qr, "PNG", x + 3, y + 10, 24, 24);
  doc.setTextColor(12, 33, 92);
  text(doc, "Carte personnelle et non cessible.", x + 30, y + 13, 7, 52, true);
  text(doc, "En cas de perte, merci de la rapporter à :", x + 30, y + 17.5, 6.5, 52);
  text(doc, s.address, x + 30, y + 22, 6.5, 52);
  text(doc, s.phone, x + 30, y + 26.5, 6.5, 52);
  text(doc, s.email, x + 30, y + 31, 6.5, 52);
  text(doc, "Le Directeur", x + 62, y + 37, 7, 40, true, true);
  text(doc, s.directorName, x + 62, y + 46, 7, 40, false, true);
}

// Une personne : 2 pages au format carte. Plusieurs : planches A4 recto puis verso.
export async function generateCards(people: CardPerson[], settings: CenterSettings, mode: "download" | "print" = "download") {
  if (!people.length) return;
  const single = people.length === 1;
  const doc = new jsPDF(single ? { orientation: "landscape", unit: "mm", format: [W, H] } : { unit: "mm", format: "a4" });
  for (let start = 0; start < people.length; start += single ? 1 : 10) {
    const group = people.slice(start, start + (single ? 1 : 10));
    const photos = await Promise.all(group.map((p) => portrait(p.photo)));
    const qrs = await Promise.all(group.map((p) => QRCode.toDataURL(`AL HASHIM | ${p.code} | ${p.firstName} ${p.lastName}`, { margin: 0, width: 300 })));
    const at = (i: number, mirror: boolean) =>
      single ? [0, 0] : [16 + (mirror ? 1 - (i % 2) : i % 2) * (W + 6.8), 8 + Math.floor(i / 2) * (H + 2.5)];
    if (start) doc.addPage();
    group.forEach((p, i) => { const [x, y] = at(i, false); front(doc, x, y, p, settings, photos[i]); });
    doc.addPage();
    group.forEach((p, i) => { const [x, y] = at(i, true); back(doc, x, y, p, settings, qrs[i]); });
  }
  if (mode === "print") {
    doc.autoPrint();
    window.open(doc.output("bloburl"), "_blank");
  } else {
    doc.save(single ? `Carte_${people[0].code}.pdf` : `Cartes_${people.length}.pdf`);
  }
}
