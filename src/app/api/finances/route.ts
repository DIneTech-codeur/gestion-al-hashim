import { db } from "@/db";
import {
  cancelledReceipts,
  centerSettings,
  financialTransactions,
  formations,
  learners,
  payments,
} from "@/db/schema";
import { eq } from "drizzle-orm";
import { computeLearnerFinance } from "@/lib/types";
import { logAudit, requireApiAuth } from "@/lib/auth";

async function generateReceiptNumber(year: string): Promise<string> {
  const existing = await db
    .select({ receiptNumber: payments.receiptNumber })
    .from(payments);

  existing.push(...await db.select({ receiptNumber: cancelledReceipts.receiptNumber }).from(cancelledReceipts));

  let maxSeq = 0;
  for (const row of existing) {
    const m = row.receiptNumber.match(/REC-ALH-\d{4}-(\d+)/);
    if (m) {
      const n = parseInt(m[1], 10);
      if (!Number.isNaN(n) && n > maxSeq) maxSeq = n;
    }
  }
  return `REC-ALH-${year}-${String(maxSeq + 1).padStart(4, "0")}`;
}

async function generateTxReference(year: string): Promise<string> {
  const existing = await db
    .select({ reference: financialTransactions.reference })
    .from(financialTransactions);

  let maxSeq = 0;
  for (const row of existing) {
    const m = row.reference.match(/FIN-\d{4}-(\d+)/);
    if (m) {
      const n = parseInt(m[1], 10);
      if (!Number.isNaN(n) && n > maxSeq) maxSeq = n;
    }
  }
  return `FIN-${year}-${String(maxSeq + 1).padStart(4, "0")}`;
}

export async function POST(request: Request) {
  const auth = await requireApiAuth(["ADMIN", "COMPTABLE"]);
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const entity = String(body.entity || "payment");

    if (entity === "transaction") {
      const type = body.type === "RECETTE" ? "RECETTE" : "DEPENSE";
      const category = String(body.category || "AUTRE").trim();
      const label = String(body.label || "").trim();
      const amount = Math.round(Number(body.amount || 0));
      const transactionDate =
        String(body.transactionDate || "").trim() ||
        new Date().toISOString().slice(0, 10);

      if (!label || amount <= 0) {
        return Response.json(
          { error: "Veuillez saisir un libellé et un montant valide (> 0 FCFA)." },
          { status: 400 }
        );
      }

      const year = transactionDate.slice(0, 4) || "2026";
      const reference = await generateTxReference(year);

      const [created] = await db
        .insert(financialTransactions)
        .values({
          reference,
          type,
          category,
          label,
          amount,
          transactionDate,
          paymentMethod: String(body.paymentMethod || "ESPECES"),
          beneficiaryOrPayer: body.beneficiaryOrPayer
            ? String(body.beneficiaryOrPayer).trim()
            : null,
          notes: body.notes ? String(body.notes).trim() : null,
          recordedBy: auth.user.fullName,
          isDemo: false,
        })
        .returning();

      await logAudit({
        user: auth.user,
        action: type === "RECETTE" ? "ENREGISTREMENT_RECETTE" : "ENREGISTREMENT_DEPENSE",
        module: "FINANCES",
        entityId: created.reference,
        details: `${type} ${created.reference}: ${created.label} (${created.amount.toLocaleString("fr-FR")} FCFA)`,
      });

      return Response.json({ transaction: created }, { status: 201 });
    }

    // Enregistrement d'un paiement apprenant
    const learnerId = Number(body.learnerId);
    const paymentType = String(body.paymentType || "TRANCHE_1");
    const amount = Math.round(Number(body.amount || 0));
    const paymentDate =
      String(body.paymentDate || "").trim() ||
      new Date().toISOString().slice(0, 10);

    if (!learnerId || amount <= 0) {
      return Response.json(
        { error: "Veuillez sélectionner un apprenant et saisir un montant valide." },
        { status: 400 }
      );
    }

    const [learner] = await db
      .select()
      .from(learners)
      .where(eq(learners.id, learnerId))
      .limit(1);

    if (!learner) {
      return Response.json({ error: "Apprenant introuvable." }, { status: 404 });
    }

    const [settings] = await db.select().from(centerSettings).limit(1);
    const [formation] = await db.select().from(formations).where(eq(formations.id, learner.formationId)).limit(1);
    const paid = await db.select().from(payments).where(eq(payments.learnerId, learnerId));
    const { remainingDue } = computeLearnerFinance(learner as never, paid as never, settings as never, formation as never);
    if (amount > remainingDue) {
      return Response.json(
        { error: `Paiement refusé : le reste à payer est de ${remainingDue.toLocaleString("fr-FR")} FCFA.` },
        { status: 400 }
      );
    }

    const year = paymentDate.slice(0, 4) || "2026";
    const receiptNumber = await generateReceiptNumber(year);

    const [created] = await db
      .insert(payments)
      .values({
        receiptNumber,
        learnerId,
        paymentType,
        amount,
        paymentMethod: String(body.paymentMethod || "ESPECES"),
        paymentDate,
        reference: body.reference ? String(body.reference).trim() : null,
        notes: body.notes ? String(body.notes).trim() : null,
        recordedBy: auth.user.fullName,
        isDemo: false,
      })
      .returning();

    await logAudit({
      user: auth.user,
      action: "PAIEMENT_SCOLARITE",
      module: "FINANCES",
      entityId: created.receiptNumber,
      details: `Reçu ${created.receiptNumber} — ${learner.firstName} ${learner.lastName} (${learner.matricule}) : ${created.amount.toLocaleString("fr-FR")} FCFA (${created.paymentType})`,
    });

    return Response.json({ payment: created }, { status: 201 });
  } catch (error) {
    console.error("Erreur POST finances:", error);
    return Response.json(
      { error: "Impossible d'enregistrer l'opération financière." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  // Modification des paramètres tarifaires : strictement réservée à l'Administrateur autorisé
  const auth = await requireApiAuth(["ADMIN"]);
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const registrationFee = Math.max(0, Math.round(Number(body.registrationFee)));
    const annualTuitionFee = Math.max(0, Math.round(Number(body.annualTuitionFee)));
    const tranche1Amount = Math.max(0, Math.round(Number(body.tranche1Amount)));
    const tranche2Amount = Math.max(0, Math.round(Number(body.tranche2Amount)));
    const tranche3Amount = Math.max(0, Math.round(Number(body.tranche3Amount)));

    if (
      Number.isNaN(registrationFee) ||
      Number.isNaN(annualTuitionFee) ||
      Number.isNaN(tranche1Amount) ||
      Number.isNaN(tranche2Amount) ||
      Number.isNaN(tranche3Amount)
    ) {
      return Response.json(
        { error: "Montants tarifaires invalides." },
        { status: 400 }
      );
    }

    const [current] = await db.select().from(centerSettings).limit(1);
    if (!current) {
      return Response.json({ error: "Paramètres introuvables." }, { status: 404 });
    }

    const [updated] = await db
      .update(centerSettings)
      .set({
        registrationFee,
        annualTuitionFee,
        tranche1Amount,
        tranche2Amount,
        tranche3Amount,
        updatedAt: new Date(),
      })
      .where(eq(centerSettings.id, current.id))
      .returning();

    // Optionnellement synchroniser le tarif annuel des formations standards si demandé
    if (body.syncFormationsAnnualFee) {
      await db.update(formations).set({ annualFee: annualTuitionFee });
    }

    await logAudit({
      user: auth.user,
      action: "MODIFICATION_TARIFS",
      module: "FINANCES",
      entityId: updated.id,
      details: `Nouveaux tarifs : Inscription=${registrationFee} FCFA, Annuel=${annualTuitionFee} FCFA (T1=${tranche1Amount}, T2=${tranche2Amount}, T3=${tranche3Amount})`,
    });

    return Response.json({ settings: updated });
  } catch (error) {
    console.error("Erreur PATCH tarifs:", error);
    return Response.json(
      { error: "Erreur lors de la mise à jour des tarifs." },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  // Annulation/suppression d'une écriture comptable : strictement réservée à l'ADMIN avec journalisation
  const auth = await requireApiAuth(["ADMIN"]);
  if (!auth.ok) return auth.response;

  try {
    const { searchParams } = new URL(request.url);
    const entity = String(searchParams.get("entity") || "payment");
    const id = Number(searchParams.get("id"));
    if (!id) {
      return Response.json({ error: "Identifiant manquant." }, { status: 400 });
    }

    if (entity === "transaction") {
      const [existing] = await db
        .select()
        .from(financialTransactions)
        .where(eq(financialTransactions.id, id))
        .limit(1);
      if (existing) {
        await db
          .delete(financialTransactions)
          .where(eq(financialTransactions.id, id));
        await logAudit({
          user: auth.user,
          action: "ANNULATION_TRANSACTION",
          module: "FINANCES",
          entityId: existing.reference,
          details: `Suppression de l'écriture ${existing.reference} (${existing.amount} FCFA — ${existing.label})`,
        });
      }
      return Response.json({ ok: true });
    }

    const [existingPayment] = await db
      .select()
      .from(payments)
      .where(eq(payments.id, id))
      .limit(1);

    const reason = String(searchParams.get("reason") || "").trim();
    if (reason.length < 3) {
      return Response.json({ error: "Indiquez le motif de l'annulation." }, { status: 400 });
    }

    if (existingPayment) {
      // Le numéro reste réservé : le reçu annulé est conservé à part.
      await db.transaction(async (tx) => {
        await tx.insert(cancelledReceipts).values({
          receiptNumber: existingPayment.receiptNumber,
          learnerId: existingPayment.learnerId,
          amount: existingPayment.amount,
          reason,
          cancelledBy: auth.user.fullName,
        });
        await tx.delete(payments).where(eq(payments.id, id));
      });
      await logAudit({
        user: auth.user,
        action: "ANNULATION_PAIEMENT",
        module: "FINANCES",
        entityId: existingPayment.receiptNumber,
        details: `Annulation du reçu ${existingPayment.receiptNumber} (${existingPayment.amount} FCFA). Motif : ${reason}`,
      });
    }

    return Response.json({ ok: true });
  } catch (error) {
    console.error("Erreur DELETE finances:", error);
    return Response.json(
      { error: "Impossible d'annuler cette écriture." },
      { status: 500 }
    );
  }
}
