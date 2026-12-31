import { db } from "@/db";
import { announcements } from "@/db/schema";
import { eq } from "drizzle-orm";
import { logAudit, requireApiAuth } from "@/lib/auth";

export async function POST(request: Request) {
  const auth = await requireApiAuth([
    "ADMIN",
    "SECRETARIAT",
    "COMPTABLE",
    "ENSEIGNANT",
  ]);
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const title = String(body.title || "").trim();
    const content = String(body.content || "").trim();
    const category = String(body.category || "ANNONCE_INTERNE");
    const targetAudience = String(body.targetAudience || "TOUS");

    if (!title || !content) {
      return Response.json(
        { error: "Veuillez saisir le titre et le contenu du message." },
        { status: 400 }
      );
    }

    const [created] = await db
      .insert(announcements)
      .values({
        title,
        content,
        category,
        targetAudience,
        formationId: body.formationId ? Number(body.formationId) : null,
        isPinned: Boolean(body.isPinned),
        publishedBy: `${auth.user.fullName} (${auth.user.role})`,
        isDemo: false,
      })
      .returning();

    await logAudit({
      user: auth.user,
      action: "PUBLICATION_COMMUNICATION",
      module: "COMMUNICATION",
      entityId: created.id,
      details: `Publication "${created.title}" [${created.category} -> ${created.targetAudience}]`,
    });

    return Response.json({ announcement: created }, { status: 201 });
  } catch (error) {
    console.error("Erreur POST communications:", error);
    return Response.json(
      { error: "Impossible de publier l'annonce." },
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
      return Response.json({ error: "Identifiant requis." }, { status: 400 });
    }

    const [updated] = await db
      .update(announcements)
      .set({ isPinned: Boolean(body.isPinned) })
      .where(eq(announcements.id, id))
      .returning();

    return Response.json({ announcement: updated });
  } catch (error) {
    console.error("Erreur PATCH communications:", error);
    return Response.json(
      { error: "Impossible de modifier l'annonce." },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  const auth = await requireApiAuth(["ADMIN", "SECRETARIAT"]);
  if (!auth.ok) return auth.response;

  try {
    const { searchParams } = new URL(request.url);
    const id = Number(searchParams.get("id"));
    if (!id) {
      return Response.json({ error: "Identifiant requis." }, { status: 400 });
    }

    await db.delete(announcements).where(eq(announcements.id, id));
    await logAudit({
      user: auth.user,
      action: "SUPPRESSION_COMMUNICATION",
      module: "COMMUNICATION",
      entityId: id,
      details: `Suppression de l'annonce #${id}`,
    });

    return Response.json({ ok: true });
  } catch (error) {
    console.error("Erreur DELETE communications:", error);
    return Response.json(
      { error: "Impossible de supprimer l'annonce." },
      { status: 500 }
    );
  }
}
