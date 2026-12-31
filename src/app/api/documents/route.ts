import { db } from "@/db";
import { administrativeDocuments } from "@/db/schema";
import { eq } from "drizzle-orm";
import { logAudit, requireApiAuth } from "@/lib/auth";

async function generateDocNumber(year: string): Promise<string> {
  const existing = await db
    .select({ documentNumber: administrativeDocuments.documentNumber })
    .from(administrativeDocuments);
  let maxSeq = 0;
  for (const row of existing) {
    const m = row.documentNumber.match(/DOC-ALH-\d{4}-(\d+)/);
    if (m) {
      const n = parseInt(m[1], 10);
      if (!Number.isNaN(n) && n > maxSeq) maxSeq = n;
    }
  }
  return `DOC-ALH-${year}-${String(maxSeq + 1).padStart(4, "0")}`;
}

export async function POST(request: Request) {
  const auth = await requireApiAuth(["ADMIN", "SECRETARIAT"]);
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const documentType = String(body.documentType || "ATTESTATION_FORMATION");
    const title = String(body.title || "").trim();
    const issueDate =
      String(body.issueDate || "").trim() ||
      new Date().toISOString().slice(0, 10);

    if (!title) {
      return Response.json(
        { error: "Veuillez saisir l'intitulé du document administratif." },
        { status: 400 }
      );
    }

    const year = issueDate.slice(0, 4) || "2026";
    const documentNumber = await generateDocNumber(year);

    const [created] = await db
      .insert(administrativeDocuments)
      .values({
        documentNumber,
        documentType,
        learnerId: body.learnerId ? Number(body.learnerId) : null,
        title,
        issueDate,
        mention: body.mention ? String(body.mention).trim() : null,
        notes: body.notes ? String(body.notes).trim() : null,
        isArchived: false,
        issuedBy: auth.user.fullName,
        isDemo: false,
      })
      .returning();

    await logAudit({
      user: auth.user,
      action: "EMISSION_DOCUMENT",
      module: "ADMINISTRATION",
      entityId: created.documentNumber,
      details: `Émission ${created.documentNumber} (${created.documentType}) : ${created.title}`,
    });

    return Response.json({ document: created }, { status: 201 });
  } catch (error) {
    console.error("Erreur POST documents:", error);
    return Response.json(
      { error: "Impossible d'émettre ce document." },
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
      return Response.json({ error: "Identifiant manquant." }, { status: 400 });
    }

    const [updated] = await db
      .update(administrativeDocuments)
      .set({
        isArchived: Boolean(body.isArchived),
      })
      .where(eq(administrativeDocuments.id, id))
      .returning();

    await logAudit({
      user: auth.user,
      action: updated.isArchived ? "ARCHIVAGE_DOCUMENT" : "DESARCHIVAGE_DOCUMENT",
      module: "ADMINISTRATION",
      entityId: updated.documentNumber,
      details: `${updated.isArchived ? "Archivage" : "Restauration"} du document ${updated.documentNumber}`,
    });

    return Response.json({ document: updated });
  } catch (error) {
    console.error("Erreur PATCH documents:", error);
    return Response.json(
      { error: "Impossible de modifier l'état d'archivage." },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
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
      .from(administrativeDocuments)
      .where(eq(administrativeDocuments.id, id))
      .limit(1);

    if (existing) {
      await db
        .delete(administrativeDocuments)
        .where(eq(administrativeDocuments.id, id));
      await logAudit({
        user: auth.user,
        action: "SUPPRESSION_DOCUMENT",
        module: "ADMINISTRATION",
        entityId: existing.documentNumber,
        details: `Suppression du document ${existing.documentNumber}`,
      });
    }

    return Response.json({ ok: true });
  } catch (error) {
    console.error("Erreur DELETE documents:", error);
    return Response.json(
      { error: "Impossible de supprimer ce document." },
      { status: 500 }
    );
  }
}
