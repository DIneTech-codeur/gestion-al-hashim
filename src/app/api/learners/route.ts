import { db } from "@/db";
import { centerSettings, learners, payments } from "@/db/schema";
import { eq, count as countRows } from "drizzle-orm";
import { logAudit, requireApiAuth } from "@/lib/auth";

async function generateUniqueMatricule(yearPrefix: string): Promise<string> {
  const existing = await db
    .select({ matricule: learners.matricule })
    .from(learners);

  let maxSeq = 0;
  for (const row of existing) {
    const match = row.matricule.match(/ALH-\d{4}-(\d+)/);
    if (match) {
      const n = parseInt(match[1], 10);
      if (!Number.isNaN(n) && n > maxSeq) maxSeq = n;
    }
  }
  const nextSeq = String(maxSeq + 1).padStart(4, "0");
  return `ALH-${yearPrefix}-${nextSeq}`;
}

export async function POST(request: Request) {
  const auth = await requireApiAuth(["ADMIN", "SECRETARIAT"]);
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const firstName = String(body.firstName || "").trim();
    const lastName = String(body.lastName || "").trim();
    const birthDate = String(body.birthDate || "").trim();
    const birthPlace = String(body.birthPlace || "").trim();
    const address = String(body.address || "").trim();
    const guardianName = String(body.guardianName || "").trim();
    const guardianPhone = String(body.guardianPhone || "").trim();
    const emergencyContactName = String(
      body.emergencyContactName || guardianName
    ).trim();
    const emergencyContactPhone = String(
      body.emergencyContactPhone || guardianPhone
    ).trim();
    const formationId = Number(body.formationId);

    if (
      !firstName ||
      !lastName ||
      !birthDate ||
      !birthPlace ||
      !address ||
      !guardianName ||
      !guardianPhone ||
      !formationId
    ) {
      return Response.json(
        {
          error:
            "Veuillez renseigner tous les champs obligatoires de l'apprenant et du tuteur.",
        },
        { status: 400 }
      );
    }

    const [settings] = await db.select().from(centerSettings).limit(1);
    const enrollmentDate =
      String(body.enrollmentDate || "").trim() ||
      new Date().toISOString().slice(0, 10);
    const yearPrefix = enrollmentDate.slice(0, 4) || "2026";
    const matricule = await generateUniqueMatricule(yearPrefix);

    // Seul l'administrateur peut définir une remise dès l'inscription
    const discountAmount =
      auth.user.role === "ADMIN" ? Math.max(0, Number(body.discountAmount || 0)) : 0;

    const [created] = await db
      .insert(learners)
      .values({
        matricule,
        firstName,
        lastName,
        gender: body.gender === "F" ? "F" : "M",
        birthDate,
        birthPlace,
        nationality: String(body.nationality || "Béninoise").trim(),
        photoDataUrl: body.photoDataUrl ? String(body.photoDataUrl) : null,
        address,
        phone: body.phone ? String(body.phone).trim() : null,
        guardianName,
        guardianRelation: String(body.guardianRelation || "Père").trim(),
        guardianPhone,
        guardianProfession: body.guardianProfession
          ? String(body.guardianProfession).trim()
          : null,
        guardianAddress: body.guardianAddress
          ? String(body.guardianAddress).trim()
          : null,
        emergencyContactName,
        emergencyContactPhone,
        formationId,
        classGroupId: body.classGroupId ? Number(body.classGroupId) : null,
        enrollmentDate,
        academicYear:
          String(body.academicYear || "").trim() ||
          settings?.academicYear ||
          "2025-2026",
        isReinscription: Boolean(body.isReinscription),
        status: String(body.status || "ACTIF"),
        previousSchooling: body.previousSchooling
          ? String(body.previousSchooling).trim()
          : null,
        quranLevel: String(
          body.quranLevel || "Juz Amma - Initiation Tajwid"
        ).trim(),
        administrativeNotes: body.administrativeNotes
          ? String(body.administrativeNotes).trim()
          : null,
        discountAmount,
        discountReason:
          discountAmount > 0 && body.discountReason
            ? String(body.discountReason).trim()
            : null,
        discountApprovedBy: discountAmount > 0 ? auth.user.fullName : null,
        needsBoarding: Boolean(body.needsBoarding),
        isArchived: false,
        isDemo: false,
      })
      .returning();

    await logAudit({
      user: auth.user,
      action: "INSCRIPTION_APPRENANT",
      module: "APPRENANTS",
      entityId: created.matricule,
      details: `Inscription de ${created.firstName} ${created.lastName} (${created.matricule})`,
    });

    return Response.json({ learner: created }, { status: 201 });
  } catch (error) {
    console.error("Erreur création apprenant:", error);
    return Response.json(
      { error: "Impossible d'enregistrer l'apprenant." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  const auth = await requireApiAuth(["ADMIN", "SECRETARIAT"]);
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const id = Number(body.id);
    if (!id) {
      return Response.json({ error: "Identifiant apprenant manquant." }, { status: 400 });
    }

    const [existing] = await db
      .select()
      .from(learners)
      .where(eq(learners.id, id))
      .limit(1);

    if (!existing) {
      return Response.json({ error: "Apprenant introuvable." }, { status: 404 });
    }

    // Action dédiée : remise exceptionnelle autorisée par la Direction (ADMIN uniquement)
    if (body.action === "UPDATE_DISCOUNT") {
      if (auth.user.role !== "ADMIN") {
        return Response.json(
          {
            error:
              "Seul l'Administrateur Principal (Direction) peut autoriser ou modifier une remise financière.",
          },
          { status: 403 }
        );
      }

      const discountAmount = Math.max(0, Number(body.discountAmount || 0));
      const discountReason = String(body.discountReason || "").trim();

      const [updated] = await db
        .update(learners)
        .set({
          discountAmount,
          discountReason: discountAmount > 0 ? discountReason || "Autorisation Direction" : null,
          discountApprovedBy: discountAmount > 0 ? auth.user.fullName : null,
        })
        .where(eq(learners.id, id))
        .returning();

      await logAudit({
        user: auth.user,
        action: "REMISE_DIRECTION",
        module: "FINANCES",
        entityId: existing.matricule,
        details: `Remise fixée à ${discountAmount.toLocaleString("fr-FR")} FCFA pour ${existing.firstName} ${existing.lastName} (${existing.matricule}). Motif: ${discountReason || "Direction"}`,
      });

      return Response.json({ learner: updated });
    }

    // Mise à jour dossier / statut / archivage
    const updatePayload: Partial<typeof learners.$inferInsert> = {
      firstName: body.firstName !== undefined ? String(body.firstName).trim() : existing.firstName,
      lastName: body.lastName !== undefined ? String(body.lastName).trim() : existing.lastName,
      gender: body.gender !== undefined ? (body.gender === "F" ? "F" : "M") : existing.gender,
      birthDate: body.birthDate !== undefined ? String(body.birthDate).trim() : existing.birthDate,
      birthPlace: body.birthPlace !== undefined ? String(body.birthPlace).trim() : existing.birthPlace,
      nationality: body.nationality !== undefined ? String(body.nationality).trim() : existing.nationality,
      photoDataUrl:
        body.photoDataUrl !== undefined && !String(body.photoDataUrl).startsWith("/api/")
          ? body.photoDataUrl
            ? String(body.photoDataUrl)
            : null
          : existing.photoDataUrl,
      address: body.address !== undefined ? String(body.address).trim() : existing.address,
      phone: body.phone !== undefined ? (body.phone ? String(body.phone).trim() : null) : existing.phone,
      guardianName:
        body.guardianName !== undefined ? String(body.guardianName).trim() : existing.guardianName,
      guardianRelation:
        body.guardianRelation !== undefined
          ? String(body.guardianRelation).trim()
          : existing.guardianRelation,
      guardianPhone:
        body.guardianPhone !== undefined
          ? String(body.guardianPhone).trim()
          : existing.guardianPhone,
      guardianProfession:
        body.guardianProfession !== undefined
          ? body.guardianProfession
            ? String(body.guardianProfession).trim()
            : null
          : existing.guardianProfession,
      guardianAddress:
        body.guardianAddress !== undefined
          ? body.guardianAddress
            ? String(body.guardianAddress).trim()
            : null
          : existing.guardianAddress,
      emergencyContactName:
        body.emergencyContactName !== undefined
          ? String(body.emergencyContactName).trim()
          : existing.emergencyContactName,
      emergencyContactPhone:
        body.emergencyContactPhone !== undefined
          ? String(body.emergencyContactPhone).trim()
          : existing.emergencyContactPhone,
      formationId:
        body.formationId !== undefined ? Number(body.formationId) : existing.formationId,
      classGroupId:
        body.classGroupId !== undefined
          ? body.classGroupId
            ? Number(body.classGroupId)
            : null
          : existing.classGroupId,
      enrollmentDate:
        body.enrollmentDate !== undefined
          ? String(body.enrollmentDate).trim()
          : existing.enrollmentDate,
      isReinscription:
        body.isReinscription !== undefined
          ? Boolean(body.isReinscription)
          : existing.isReinscription,
      status: body.status !== undefined ? String(body.status) : existing.status,
      previousSchooling:
        body.previousSchooling !== undefined
          ? body.previousSchooling
            ? String(body.previousSchooling).trim()
            : null
          : existing.previousSchooling,
      quranLevel:
        body.quranLevel !== undefined ? String(body.quranLevel).trim() : existing.quranLevel,
      administrativeNotes:
        body.administrativeNotes !== undefined
          ? body.administrativeNotes
            ? String(body.administrativeNotes).trim()
            : null
          : existing.administrativeNotes,
      needsBoarding:
        body.needsBoarding !== undefined ? Boolean(body.needsBoarding) : existing.needsBoarding,
      isArchived:
        body.isArchived !== undefined ? Boolean(body.isArchived) : existing.isArchived,
    };

    if (auth.user.role === "ADMIN" && body.discountAmount !== undefined) {
      const d = Math.max(0, Number(body.discountAmount || 0));
      updatePayload.discountAmount = d;
      updatePayload.discountReason =
        d > 0
          ? String(body.discountReason || existing.discountReason || "Direction")
          : null;
      updatePayload.discountApprovedBy = d > 0 ? auth.user.fullName : null;
    }

    const [updated] = await db
      .update(learners)
      .set(updatePayload)
      .where(eq(learners.id, id))
      .returning();

    await logAudit({
      user: auth.user,
      action: "MODIFICATION_APPRENANT",
      module: "APPRENANTS",
      entityId: updated.matricule,
      details: `Mise à jour du dossier de ${updated.firstName} ${updated.lastName} (${updated.matricule}) — Statut: ${updated.status}${updated.isArchived ? " [Archivé]" : ""}`,
    });

    return Response.json({ learner: updated });
  } catch (error) {
    console.error("Erreur mise à jour apprenant:", error);
    return Response.json(
      { error: "Erreur lors de la mise à jour du dossier." },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  // Protection stricte contre les suppressions accidentelles : réservé à l'Administrateur Principal
  const auth = await requireApiAuth(["ADMIN"]);
  if (!auth.ok) return auth.response;

  try {
    const { searchParams } = new URL(request.url);
    const id = Number(searchParams.get("id"));
    if (!id) {
      return Response.json({ error: "Identifiant requis." }, { status: 400 });
    }

    const [existing] = await db
      .select()
      .from(learners)
      .where(eq(learners.id, id))
      .limit(1);

    if (!existing) {
      return Response.json({ error: "Apprenant introuvable." }, { status: 404 });
    }

    const [{ count }] = await db
      .select({ count: countRows() })
      .from(payments)
      .where(eq(payments.learnerId, id));

    if (count > 0) {
      return Response.json(
        {
          error: `Cet apprenant possède ${count} paiement(s) comptable(s) enregistré(s). Privilégiez l'archivage du dossier afin de préserver l'intégrité comptable.`,
        },
        { status: 409 }
      );
    }

    await db.delete(learners).where(eq(learners.id, id));

    await logAudit({
      user: auth.user,
      action: "SUPPRESSION_APPRENANT",
      module: "APPRENANTS",
      entityId: existing.matricule,
      details: `Suppression définitive autorisée par l'Administrateur de ${existing.firstName} ${existing.lastName} (${existing.matricule})`,
    });

    return Response.json({ ok: true });
  } catch (error) {
    console.error("Erreur suppression apprenant:", error);
    return Response.json(
      { error: "Impossible de supprimer ce dossier (données liées existantes)." },
      { status: 500 }
    );
  }
}
