import { generateCards } from "./cards";
import { LOGO } from "./logo";
import { jsPDF } from "jspdf";
import { isStandalone } from "./transport";
import {
  AdministrativeDocument,
  CenterSettings,
  EvaluationRecord,
  FinancialTransaction,
  Formation,
  Learner,
  PaymentRecord,
  computeLearnerFinance,
  DOCUMENT_TYPE_LABELS,
  formatFCFA,
  PAYMENT_METHOD_LABELS,
  PAYMENT_TYPE_LABELS,
} from "./types";

function cleanText(input: string | null | undefined): string {
  if (!input) return "";
  return input
    .replace(/[\u202F\u00A0]/g, " ")
    .replace(/[—–]/g, "-")
    .replace(/[’‘]/g, "'")
    .replace(/[“”]/g, '"');
}

function finalizePdf(
  doc: jsPDF,
  filename: string,
  mode: "download" | "print" | "share" = "download"
) {
  if (mode === "share") {
    const file = new File([doc.output("blob")], filename, { type: "application/pdf" });
    void navigator.share({ files: [file], title: filename }).catch(() => {});
    return;
  }
  if (isStandalone) {
    filename = `DEMO_${filename}`;
    for (let page = 1; page <= doc.getNumberOfPages(); page++) {
      doc.setPage(page);
      const width = doc.internal.pageSize.getWidth();
      const height = doc.internal.pageSize.getHeight();
      doc.setFont("helvetica", "bold");
      doc.setFontSize(11);
      doc.setTextColor(171, 48, 35);
      doc.text("DÉMONSTRATION - SPÉCIMEN SANS VALEUR OFFICIELLE", width / 2, height - 3.8, { align: "center" });
      doc.saveGraphicsState();
      doc.setGState(doc.GState({ opacity: 0.22 }));
      doc.setFontSize(41);
      doc.text("SPÉCIMEN", width * 0.30, height * 0.59, { angle: 31 });
      if (filename.startsWith("DEMO_Carte_")) {
        doc.setFontSize(26);
        doc.text("SPÉCIMEN", 49, 116, { angle: 29 });
        doc.text("SPÉCIMEN", 49, 188, { angle: 29 });
      }
      doc.restoreGraphicsState();
    }
  }
  if (mode === "print" && typeof window !== "undefined") {
    doc.autoPrint();
    const blobUrl = doc.output("bloburl");
    window.open(blobUrl, "_blank");
  } else {
    doc.save(filename);
  }
}

function drawInstitutionalHeader(
  doc: jsPDF,
  settings: CenterSettings,
  docTitle: string,
  docRef?: string
): number {
  const pageWidth = doc.internal.pageSize.getWidth();

  // Bandeau supérieur vert émeraude profond
  doc.setFillColor(12, 33, 92); // #064E3B
  doc.rect(0, 0, pageWidth, 28, "F");

  // Filet doré décoratif
  doc.setFillColor(180, 83, 9); // #B45309
  doc.rect(0, 28, pageWidth, 2.2, "F");
  doc.addImage(LOGO, "JPEG", 4, 4, 20, 20, "logo");

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.text(
    cleanText(
      `REPUBLIQUE DU BENIN  |  DEPARTEMENT DE LA DONGA  |  COMMUNE DE ${settings.city.toUpperCase()}`
    ),
    pageWidth / 2,
    8,
    { align: "center" }
  );

  doc.setFontSize(12.5);
  doc.text(cleanText(settings.centerName.toUpperCase()), pageWidth / 2, 16, {
    align: "center",
  });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.text(
    cleanText(
      `${settings.address}  -  Tel: ${settings.phone}  -  Email: ${settings.email}`
    ),
    pageWidth / 2,
    23,
    { align: "center" }
  );

  // Bloc titre du document
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(14, 35, pageWidth - 28, 16, 2, 2, "FD");

  doc.setTextColor(12, 33, 92);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text(cleanText(docTitle), 20, 44.5);

  if (docRef) {
    doc.setTextColor(180, 83, 9);
    doc.setFontSize(9.5);
    doc.text(cleanText(docRef), pageWidth - 20, 44.5, { align: "right" });
  }

  return 58;
}

function drawFooter(doc: jsPDF, settings: CenterSettings) {
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  doc.setDrawColor(203, 213, 225);
  doc.line(14, pageHeight - 14, pageWidth - 14, pageHeight - 14);
  doc.setFont("helvetica", "italic");
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text(
    cleanText(
      `AL-HASHIM MANAGEMENT - ${settings.centerName} (${settings.city}, ${settings.country}) - Edité le ${new Date().toLocaleDateString("fr-FR")}`
    ),
    pageWidth / 2,
    pageHeight - 8.5,
    { align: "center" }
  );
}

// =========================================================
// 1. FICHE INDIVIDUELLE DE L'APPRENANT (PDF)
// =========================================================
export function generateLearnerSheetPdf(params: Parameters<typeof build_generateLearnerSheetPdf>[0]) {
  void withPhoto(params.learner).then((learner) => build_generateLearnerSheetPdf({ ...params, learner }));
}

function build_generateLearnerSheetPdf(params: {
  learner: Learner;
  formation?: Formation;
  className?: string;
  payments: PaymentRecord[];
  evaluations: EvaluationRecord[];
  settings: CenterSettings;
  mode?: "download" | "print";
}) {
  const {
    learner,
    formation,
    className,
    payments,
    evaluations,
    settings,
    mode = "download",
  } = params;

  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  let y = drawInstitutionalHeader(
    doc,
    settings,
    "FICHE INDIVIDUELLE D'INSCRIPTION & DE SUIVI",
    `Matricule : ${learner.matricule}`
  );

  // Encadré Photo / Initiales à droite
  const photoX = 162;
  const photoY = y;
  doc.setDrawColor(12, 33, 92);
  doc.setLineWidth(0.4);
  doc.roundedRect(photoX, photoY, 34, 40, 2, 2, "S");

  if (
    learner.photoDataUrl &&
    (learner.photoDataUrl.startsWith("data:image/jpeg") ||
      learner.photoDataUrl.startsWith("data:image/png"))
  ) {
    try {
      const fmt = learner.photoDataUrl.startsWith("data:image/png")
        ? "PNG"
        : "JPEG";
      doc.addImage(learner.photoDataUrl, fmt, photoX + 1, photoY + 1, 32, 38);
    } catch {
      doc.setFontSize(14);
      doc.setTextColor(12, 33, 92);
      doc.text(
        `${learner.firstName.charAt(0)}${learner.lastName.charAt(0)}`,
        photoX + 17,
        photoY + 22,
        { align: "center" }
      );
    }
  } else {
    doc.setFillColor(238, 242, 251);
    doc.rect(photoX + 1, photoY + 1, 32, 38, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(16);
    doc.setTextColor(12, 33, 92);
    doc.text(
      cleanText(`${learner.firstName.charAt(0)}${learner.lastName.charAt(0)}`),
      photoX + 17,
      photoY + 21,
      { align: "center" }
    );
    doc.setFontSize(7);
    doc.text("PHOTO OFFICIELLE", photoX + 17, photoY + 33, {
      align: "center",
    });
  }

  // Section 1 : Identité de l'apprenant
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(12, 33, 92);
  doc.text("1. IDENTITE DE L'APPRENANT", 14, y + 4);
  y += 9;

  const infoRows: [string, string][] = [
    ["Nom et Prénoms", `${learner.lastName.toUpperCase()} ${learner.firstName}`],
    ["Sexe / Nationalité", `${learner.gender === "F" ? "Féminin" : "Masculin"}  -  ${learner.nationality}`],
    ["Date et lieu de naissance", `${learner.birthDate} à ${learner.birthPlace}`],
    ["Adresse de résidence", learner.address],
    ["Téléphone apprenant", learner.phone || "Non renseigné"],
    ["Statut actuel", `${learner.status}${learner.needsBoarding ? " (Interne - Hébergé)" : " (Externe)"}`],
  ];

  doc.setFontSize(9);
  for (const [label, val] of infoRows) {
    doc.setFont("helvetica", "bold");
    doc.setTextColor(71, 85, 105);
    doc.text(cleanText(`${label} :`), 16, y);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(15, 23, 42);
    doc.text(cleanText(val), 62, y);
    y += 6.2;
  }

  y += 4;
  // Section 2 : Parents / Tuteurs & Urgence
  doc.setFillColor(241, 245, 249);
  doc.rect(14, y, 182, 7, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.setTextColor(12, 33, 92);
  doc.text("2. PARENTS / TUTEUR LEGAL & CONTACTS D'URGENCE", 17, y + 4.8);
  y += 12;

  const guardianRows: [string, string][] = [
    [
      "Parent / Tuteur",
      `${learner.guardianName} (${learner.guardianRelation})${learner.guardianProfession ? " - " + learner.guardianProfession : ""}`,
    ],
    ["Téléphone Tuteur", learner.guardianPhone],
    ["Adresse Tuteur", learner.guardianAddress || learner.address],
    [
      "Contact d'urgence",
      `${learner.emergencyContactName}  -  Tél : ${learner.emergencyContactPhone}`,
    ],
  ];

  doc.setFontSize(9);
  for (const [label, val] of guardianRows) {
    doc.setFont("helvetica", "bold");
    doc.setTextColor(71, 85, 105);
    doc.text(cleanText(`${label} :`), 16, y);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(15, 23, 42);
    doc.text(cleanText(val), 62, y);
    y += 6;
  }

  y += 3;
  // Section 3 : Affectation Pédagogique & Quran
  doc.setFillColor(241, 245, 249);
  doc.rect(14, y, 182, 7, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.setTextColor(12, 33, 92);
  doc.text("3. FORMATION PROFESSIONNELLE & PARCOURS CORANIQUE", 17, y + 4.8);
  y += 12;

  const pedaRows: [string, string][] = [
    ["Filière choisie", formation?.name || "Formation AL-HASHIM"],
    ["Classe / Groupe", className || "Affectation générale"],
    [
      "Date d'inscription",
      `${learner.enrollmentDate} (Année académique ${learner.academicYear} - ${learner.isReinscription ? "Réinscription" : "Nouvelle inscription"})`,
    ],
    ["Niveau Saint Quran", learner.quranLevel],
    ["Parcours antérieur", learner.previousSchooling || "Non précisé"],
  ];

  doc.setFontSize(9);
  for (const [label, val] of pedaRows) {
    doc.setFont("helvetica", "bold");
    doc.setTextColor(71, 85, 105);
    doc.text(cleanText(`${label} :`), 16, y);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(15, 23, 42);
    const lines = doc.splitTextToSize(cleanText(val), 130);
    doc.text(lines, 62, y);
    y += 6 * lines.length;
  }

  // Section 4 : Situation financière résumée
  const fin = computeLearnerFinance(learner, payments, settings, formation);
  y += 3;
  doc.setFillColor(241, 245, 249);
  doc.rect(14, y, 182, 7, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.setTextColor(12, 33, 92);
  doc.text("4. SITUATION FINANCIERE INDIVIDUELLE", 17, y + 4.8);
  y += 12;

  doc.setFontSize(9);
  doc.setTextColor(15, 23, 42);
  doc.text(
    cleanText(
      `Total annuel exigible (avec inscription) : ${formatFCFA(fin.registrationDue + fin.tuitionGross)}   |   Remise Direction : ${formatFCFA(fin.discount)}`
    ),
    16,
    y
  );
  y += 6;
  doc.setFont("helvetica", "bold");
  doc.text(
    cleanText(
      `Net à payer : ${formatFCFA(fin.totalDue)}   |   Total versé : ${formatFCFA(fin.totalPaid)}   |   Reste à payer : ${formatFCFA(fin.remainingDue)}`
    ),
    16,
    y
  );
  y += 8;

  if (evaluations.length > 0 && y < 235) {
    doc.setFont("helvetica", "bold");
    doc.setTextColor(12, 33, 92);
    doc.text(
      cleanText(
        `Moyenne des évaluations (${evaluations.length}) : ${(
          evaluations.reduce((s, e) => s + (e.score / e.maxScore) * 20, 0) /
          evaluations.length
        ).toFixed(2)} / 20`
      ),
      16,
      y
    );
    y += 8;
  }

  // Signatures
  const sigY = Math.max(y + 6, 246);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(51, 65, 85);
  doc.text("Signature du Parent / Tuteur", 30, sigY);
  doc.text("Cachet et Signature de la Direction", 130, sigY);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.text(cleanText(settings.directorName), 130, sigY + 18);

  drawFooter(doc, settings);
  finalizePdf(doc, `Fiche_${learner.matricule}_${learner.lastName}.pdf`, mode);
}

// =========================================================
// 2. REÇU AUTOMATIQUE DE PAIEMENT (PDF)
// =========================================================
export function generatePaymentReceiptPdf(params: {
  payment: PaymentRecord;
  learner: Learner;
  formation?: Formation;
  allLearnerPayments: PaymentRecord[];
  settings: CenterSettings;
  mode?: "download" | "print" | "share";
}) {
  const {
    payment,
    learner,
    formation,
    allLearnerPayments,
    settings,
    mode = "download",
  } = params;

  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  let y = drawInstitutionalHeader(
    doc,
    settings,
    "RECU OFFICIEL DE PAIEMENT DE SCOLARITE",
    `N° ${payment.receiptNumber}`
  );

  const fin = computeLearnerFinance(
    learner,
    allLearnerPayments,
    settings,
    formation
  );

  // Encadré montant payé
  doc.setFillColor(238, 242, 251);
  doc.setDrawColor(12, 33, 92);
  doc.roundedRect(14, y, 182, 20, 2, 2, "FD");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(12, 33, 92);
  doc.text("MONTANT ENCAISSE :", 20, y + 12);
  doc.setFontSize(15);
  doc.text(cleanText(formatFCFA(payment.amount)), 190, y + 12.5, {
    align: "right",
  });

  y += 28;

  const details: [string, string][] = [
    ["Date d'encaissement", payment.paymentDate],
    ["Matricule de l'apprenant", learner.matricule],
    ["Nom et Prénoms", `${learner.lastName.toUpperCase()} ${learner.firstName}`],
    ["Formation suivie", formation?.name || "Atelier AL-HASHIM"],
    [
      "Objet du règlement",
      PAYMENT_TYPE_LABELS[payment.paymentType] || payment.paymentType,
    ],
    [
      "Mode de paiement",
      `${PAYMENT_METHOD_LABELS[payment.paymentMethod] || payment.paymentMethod}${payment.reference ? ` (Réf: ${payment.reference})` : ""}`,
    ],
    ["Enregistré par", payment.recordedBy],
    ["Observations", payment.notes || "Règlement enregistré sans réserve"],
  ];

  doc.setFontSize(9.5);
  for (const [label, val] of details) {
    doc.setFont("helvetica", "bold");
    doc.setTextColor(71, 85, 105);
    doc.text(cleanText(`${label} :`), 18, y);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(15, 23, 42);
    doc.text(cleanText(val), 72, y);
    doc.setDrawColor(241, 245, 249);
    doc.line(18, y + 2.5, 192, y + 2.5);
    y += 8.5;
  }

  y += 6;
  // Tableau récapitulatif du compte apprenant
  doc.setFillColor(12, 33, 92);
  doc.rect(14, y, 182, 8, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.text("SITUATION RECAPITULATIVE DU COMPTE DE L'APPRENANT", 18, y + 5.5);
  y += 14;

  const summaryRows: [string, string][] = [
    [
      "Inscription + Scolarité annuelle de référence",
      formatFCFA(fin.registrationDue + fin.tuitionGross),
    ],
    ["Remise autorisée par la Direction", formatFCFA(fin.discount)],
    ["Total net exigible pour l'année", formatFCFA(fin.totalDue)],
    ["Cumul total payé à ce jour (ce reçu inclus)", formatFCFA(fin.totalPaid)],
    [
      "Couverture des tranches (T1 / T2 / T3)",
      `T1: ${formatFCFA(fin.tranche1Covered)} | T2: ${formatFCFA(fin.tranche2Covered)} | T3: ${formatFCFA(fin.tranche3Covered)}`,
    ],
    ["SOLDE RESTANT A PAYER", formatFCFA(fin.remainingDue)],
  ];

  for (let i = 0; i < summaryRows.length; i++) {
    const [k, v] = summaryRows[i];
    const isLast = i === summaryRows.length - 1;
    if (isLast) {
      doc.setFillColor(254, 243, 199);
      doc.rect(14, y - 4.5, 182, 8, "F");
    }
    doc.setFont("helvetica", isLast ? "bold" : "normal");
    doc.setTextColor(isLast ? 146 : 30, isLast ? 64 : 41, isLast ? 14 : 59);
    doc.text(cleanText(k), 18, y);
    doc.setFont("helvetica", "bold");
    doc.text(cleanText(v), 192, y, { align: "right" });
    y += 7.5;
  }

  y += 16;
  doc.setTextColor(51, 65, 85);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.text("Signature du Payeur / Tuteur", 25, y);
  doc.text("Le Comptable / La Caisse AL-HASHIM", 125, y);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.text(cleanText(payment.recordedBy), 125, y + 18);

  drawFooter(doc, settings);
  finalizePdf(doc, `Recu_${payment.receiptNumber}.pdf`, mode);
}

// =========================================================
// 3. CARTE D'APPRENANT OFFICIELLE (PDF)
// =========================================================
export function generateLearnerCardPdf(params: {
  learner: Learner;
  formation?: Formation;
  settings: CenterSettings;
  mode?: "download" | "print";
}) {
  const l = params.learner;
  void generateCards([{ kind: "APPRENANT", firstName: l.firstName, lastName: l.lastName, code: l.matricule, line: params.formation?.name || "", photo: l.photoDataUrl }], params.settings, params.mode);
}

export function generateOfficialDocumentPdf(params: {
  documentRecord: AdministrativeDocument;
  learner?: Learner;
  formation?: Formation;
  settings: CenterSettings;
  mode?: "download" | "print";
}) {
  const {
    documentRecord,
    learner,
    formation,
    settings,
    mode = "download",
  } = params;

  const isCertificate =
    documentRecord.documentType === "CERTIFICAT_FIN_FORMATION";

  if (isCertificate) {
    // Format paysage solennel avec double cadre vert émeraude et or
    const doc = new jsPDF({
      orientation: "landscape",
      unit: "mm",
      format: "a4",
    });
    const w = doc.internal.pageSize.getWidth();
    const h = doc.internal.pageSize.getHeight();

    doc.setDrawColor(12, 33, 92);
    doc.setLineWidth(2.2);
    doc.rect(8, 8, w - 16, h - 16);
    doc.setDrawColor(180, 83, 9);
    doc.setLineWidth(0.8);
    doc.rect(12, 12, w - 24, h - 24);

    doc.setTextColor(12, 33, 92);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.text(
      cleanText(
        `REPUBLIQUE DU BENIN  -  COMMUNE DE ${settings.city.toUpperCase()}`
      ),
      w / 2,
      24,
      { align: "center" }
    );
    doc.setFontSize(15);
    doc.text(cleanText(settings.centerName.toUpperCase()), w / 2, 33, {
      align: "center",
    });

    doc.setTextColor(180, 83, 9);
    doc.setFontSize(22);
    doc.text("CERTIFICAT DE FIN DE FORMATION", w / 2, 52, {
      align: "center",
    });

    doc.setFont("helvetica", "normal");
    doc.setFontSize(11.5);
    doc.setTextColor(30, 41, 59);
    doc.text(
      cleanText(
        `Nous soussigné, Direction Générale de l'${settings.centerName}, certifions que :`
      ),
      w / 2,
      68,
      { align: "center" }
    );

    const fullName = learner
      ? `${learner.firstName} ${learner.lastName.toUpperCase()}`
      : documentRecord.title;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(20);
    doc.setTextColor(12, 33, 92);
    doc.text(cleanText(fullName), w / 2, 84, { align: "center" });

    if (learner) {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(11);
      doc.setTextColor(51, 65, 85);
      doc.text(
        cleanText(
          `Né(e) le ${learner.birthDate} à ${learner.birthPlace}  -  Matricule : ${learner.matricule}`
        ),
        w / 2,
        94,
        { align: "center" }
      );
    }

    doc.setFontSize(12);
    doc.setTextColor(15, 23, 42);
    doc.text(
      "a suivi avec assiduité et validé avec succès le programme d'apprentissage du Saint Quran et du métier :",
      w / 2,
      108,
      { align: "center" }
    );

    doc.setFont("helvetica", "bold");
    doc.setFontSize(16);
    doc.setTextColor(180, 83, 9);
    doc.text(
      cleanText((formation?.name || documentRecord.title).toUpperCase()),
      w / 2,
      121,
      { align: "center" }
    );

    if (documentRecord.mention) {
      doc.setFontSize(13);
      doc.setTextColor(12, 33, 92);
      doc.text(
        cleanText(`AVEC LA MENTION : ${documentRecord.mention.toUpperCase()}`),
        w / 2,
        133,
        { align: "center" }
      );
    }

    doc.setFont("helvetica", "normal");
    doc.setFontSize(10.5);
    doc.setTextColor(51, 65, 85);
    doc.text(
      cleanText(
        `En foi de quoi, le présent certificat (Réf. ${documentRecord.documentNumber}) lui est délivré à ${settings.city}, le ${documentRecord.issueDate}, pour servir et valoir ce que de droit.`
      ),
      w / 2,
      148,
      { align: "center" }
    );

    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.text("Le Responsable Pédagogique", 65, 168, { align: "center" });
    doc.text("Le Directeur Général AL-HASHIM", w - 65, 168, {
      align: "center",
    });
    doc.setFont("helvetica", "normal");
    doc.text(cleanText(settings.directorName), w - 65, 186, {
      align: "center",
    });

    finalizePdf(
      doc,
      `Certificat_${documentRecord.documentNumber}.pdf`,
      mode
    );
    return;
  }

  // Attestation officielle en format A4 portrait
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  let y = drawInstitutionalHeader(
    doc,
    settings,
    (
      DOCUMENT_TYPE_LABELS[documentRecord.documentType] ||
      documentRecord.documentType
    ).toUpperCase(),
    `Réf : ${documentRecord.documentNumber}`
  );

  y += 14;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(11.5);
  doc.setTextColor(15, 23, 42);

  const bodyParagraphs = [
    `Je soussigné, ${settings.directorName}, Directeur Général de l'${settings.centerName}, situé à ${settings.city} (${settings.country}), atteste par la présente que :`,
    learner
      ? `L'apprenant(e) ${learner.firstName} ${learner.lastName.toUpperCase()}, né(e) le ${learner.birthDate} à ${learner.birthPlace}, immatriculé(e) sous le numéro ${learner.matricule},`
      : `Objet : ${documentRecord.title}`,
    learner
      ? `est régulièrement inscrit(e) au sein de notre établissement au titre de l'année académique ${learner.academicYear} dans la filière professionnelle « ${formation?.name || "Apprentissage du Quran et des Métiers"} », combinant l'enseignement du Saint Quran et la formation technique qualifiante.`
      : documentRecord.notes || "",
    documentRecord.notes && learner ? `Observations : ${documentRecord.notes}` : "",
    `En foi de quoi, la présente attestation lui est délivrée à ${settings.city}, le ${documentRecord.issueDate}, pour servir et valoir ce que de droit.`,
  ].filter(Boolean);

  for (const para of bodyParagraphs) {
    const split = doc.splitTextToSize(cleanText(para), 174);
    doc.text(split, 18, y);
    y += split.length * 7 + 8;
  }

  y += 16;
  doc.setFont("helvetica", "bold");
  doc.text(
    cleanText(`Fait à ${settings.city}, le ${documentRecord.issueDate}`),
    122,
    y
  );
  doc.text("Le Directeur Général", 122, y + 8);
  doc.setFont("helvetica", "normal");
  doc.text(cleanText(settings.directorName), 122, y + 28);

  drawFooter(doc, settings);
  finalizePdf(doc, `Document_${documentRecord.documentNumber}.pdf`, mode);
}

// =========================================================
// 5. REGISTRE OFFICIEL DES INSCRIPTIONS (PDF)
// =========================================================
export function generateEnrollmentRegisterPdf(params: {
  learners: Learner[];
  formations: Formation[];
  settings: CenterSettings;
}) {
  const { learners, formations, settings } = params;
  const doc = new jsPDF({
    orientation: "landscape",
    unit: "mm",
    format: "a4",
  });
  let y = drawInstitutionalHeader(
    doc,
    settings,
    "REGISTRE OFFICIEL DES INSCRIPTIONS DES APPRENANTS",
    `Effectif listé : ${learners.length}`
  );

  const fMap = new Map(formations.map((f) => [f.id, f.name]));

  // En-tête de tableau
  doc.setFillColor(12, 33, 92);
  doc.rect(14, y, 269, 8, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.text("MATRICULE", 16, y + 5.5);
  doc.text("NOM & PRENOMS", 50, y + 5.5);
  doc.text("SEXE", 108, y + 5.5);
  doc.text("FORMATION", 122, y + 5.5);
  doc.text("TUTEUR & TEL", 198, y + 5.5);
  doc.text("INSCRIT LE", 246, y + 5.5);
  doc.text("STATUT", 268, y + 5.5);
  y += 13;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(15, 23, 42);

  for (const l of learners) {
    if (y > 188) {
      drawFooter(doc, settings);
      doc.addPage();
      y = 22;
    }
    doc.text(cleanText(l.matricule), 16, y);
    doc.text(
      cleanText(`${l.lastName.toUpperCase()} ${l.firstName}`).slice(0, 30),
      50,
      y
    );
    doc.text(l.gender, 110, y);
    doc.text(
      cleanText(fMap.get(l.formationId) || "-").slice(0, 38),
      122,
      y
    );
    doc.text(
      cleanText(`${l.guardianName} (${l.guardianPhone})`).slice(0, 26),
      198,
      y
    );
    doc.text(cleanText(l.enrollmentDate), 246, y);
    doc.text(cleanText(l.status), 268, y);
    doc.setDrawColor(226, 232, 240);
    doc.line(14, y + 2, 283, y + 2);
    y += 6.5;
  }

  drawFooter(doc, settings);
  finalizePdf(
    doc,
    `Registre_Inscriptions_AL_HASHIM_${new Date().toISOString().slice(0, 10)}.pdf`
  );
}

// =========================================================
// 6. RAPPORT FINANCIER OFFICIEL (JOURNALIER / MENSUEL / ANNUEL)
// =========================================================
export function generateFinancialReportPdf(params: {
  periodLabel: string;
  payments: PaymentRecord[];
  transactions: FinancialTransaction[];
  learners: Learner[];
  totalUnpaid: number;
  settings: CenterSettings;
}) {
  const {
    periodLabel,
    payments,
    transactions,
    learners,
    totalUnpaid,
    settings,
  } = params;

  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  let y = drawInstitutionalHeader(
    doc,
    settings,
    `RAPPORT FINANCIER - ${periodLabel.toUpperCase()}`,
    `Année ${settings.academicYear}`
  );

  const learnerMap = new Map(learners.map((l) => [l.id, l]));
  const tuitionIncome = payments.reduce((sum, p) => sum + p.amount, 0);
  const otherIncome = transactions
    .filter((t) => t.type === "RECETTE")
    .reduce((sum, t) => sum + t.amount, 0);
  const totalExpenses = transactions
    .filter((t) => t.type === "DEPENSE")
    .reduce((sum, t) => sum + t.amount, 0);
  const totalRevenue = tuitionIncome + otherIncome;
  const netBalance = totalRevenue - totalExpenses;

  // Cartes synthétiques
  const cards: [string, string][] = [
    ["Recettes Scolarité & Inscriptions", formatFCFA(tuitionIncome)],
    ["Autres Recettes (Ateliers / Dons)", formatFCFA(otherIncome)],
    ["Total des Recettes Encaissées", formatFCFA(totalRevenue)],
    ["Total des Dépenses Engagées", formatFCFA(totalExpenses)],
    ["Solde Net de Trésorerie (Recettes - Dépenses)", formatFCFA(netBalance)],
    ["Encours Global des Impayés Apprenants", formatFCFA(totalUnpaid)],
  ];

  doc.setFontSize(9.5);
  for (const [label, value] of cards) {
    doc.setFillColor(248, 250, 252);
    doc.rect(14, y - 4.5, 182, 7.5, "F");
    doc.setFont("helvetica", "bold");
    doc.setTextColor(51, 65, 85);
    doc.text(cleanText(label), 18, y);
    doc.setTextColor(12, 33, 92);
    doc.text(cleanText(value), 192, y, { align: "right" });
    y += 8.5;
  }

  y += 6;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(12, 33, 92);
  doc.text(
    cleanText(`DERNIERS PAIEMENTS APPRENANTS (${payments.length})`),
    14,
    y
  );
  y += 6;

  doc.setFontSize(8);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(15, 23, 42);
  for (const p of payments.slice(0, 14)) {
    if (y > 268) break;
    const l = learnerMap.get(p.learnerId);
    const who = l ? `${l.matricule} - ${l.lastName} ${l.firstName}` : `#${p.learnerId}`;
    doc.text(cleanText(`${p.paymentDate} | ${p.receiptNumber}`), 16, y);
    doc.text(cleanText(who).slice(0, 35), 72, y);
    doc.text(cleanText(p.paymentType), 138, y);
    doc.text(cleanText(formatFCFA(p.amount)), 192, y, { align: "right" });
    y += 5.5;
  }

  if (transactions.length > 0 && y < 250) {
    y += 6;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(180, 83, 9);
    doc.text(
      cleanText(`RECETTES DIVERSES & DEPENSES (${transactions.length})`),
      14,
      y
    );
    y += 6;
    doc.setFontSize(8);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(15, 23, 42);
    for (const t of transactions.slice(0, 10)) {
      if (y > 272) break;
      doc.text(cleanText(`${t.transactionDate} | [${t.type}]`), 16, y);
      doc.text(cleanText(t.label).slice(0, 52), 62, y);
      doc.text(cleanText(formatFCFA(t.amount)), 192, y, { align: "right" });
      y += 5.5;
    }
  }

  drawFooter(doc, settings);
  finalizePdf(
    doc,
    `Rapport_Financier_AL_HASHIM_${new Date().toISOString().slice(0, 10)}.pdf`
  );
}

// La liste ne transporte que l'adresse de la photo : on la récupère avant le PDF.
async function withPhoto<T extends { photoDataUrl?: string | null }>(learner: T): Promise<T> {
  if (!learner.photoDataUrl?.startsWith("/api/")) return learner;
  try {
    const res = await fetch(learner.photoDataUrl);
    if (!res.ok) throw new Error();
    const blob = await res.blob();
    const photoDataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
    return { ...learner, photoDataUrl };
  } catch {
    return { ...learner, photoDataUrl: null };
  }
}
