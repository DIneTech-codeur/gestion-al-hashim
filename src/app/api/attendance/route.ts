import { deniedClass, mayTrack } from "@/lib/teaching-scope";
import { db } from "@/db";
import { learnerAttendance } from "@/db/schema";
import { and, eq } from "drizzle-orm";
import { logAudit, requireApiAuth } from "@/lib/auth";

export async function POST(request: Request) {
  const auth = await requireApiAuth(["ADMIN", "SECRETARIAT", "ENSEIGNANT"]);
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const date =
      String(body.date || "").trim() || new Date().toISOString().slice(0, 10);

    if (!(await mayTrack(auth.user, Array.isArray(body.records) ? body.records : [body]))) return deniedClass();

    // Enregistrement en lot (feuille d'appel d'une classe ou formation)
    if (Array.isArray(body.records)) {
      const saved = [];
      for (const item of body.records) {
        const learnerId = Number(item.learnerId);
        const formationId = Number(item.formationId);
        if (!learnerId || !formationId) continue;

        const status = String(item.status || "PRESENT");
        const minutesLate =
          status === "RETARD" ? Math.max(1, Number(item.minutesLate || 10)) : 0;
        const isJustified = Boolean(item.isJustified);
        const justification = item.justification
          ? String(item.justification).trim()
          : null;

        const [existing] = await db
          .select()
          .from(learnerAttendance)
          .where(
            and(
              eq(learnerAttendance.learnerId, learnerId),
              eq(learnerAttendance.date, date)
            )
          )
          .limit(1);

        if (existing) {
          const [updated] = await db
            .update(learnerAttendance)
            .set({
              status,
              minutesLate,
              isJustified,
              justification,
              classGroupId: item.classGroupId ? Number(item.classGroupId) : null,
              recordedBy: auth.user.fullName,
            })
            .where(eq(learnerAttendance.id, existing.id))
            .returning();
          saved.push(updated);
        } else {
          const [created] = await db
            .insert(learnerAttendance)
            .values({
              learnerId,
              formationId,
              classGroupId: item.classGroupId ? Number(item.classGroupId) : null,
              date,
              status,
              minutesLate,
              isJustified,
              justification,
              recordedBy: auth.user.fullName,
              isDemo: false,
            })
            .returning();
          saved.push(created);
        }
      }

      await logAudit({
        user: auth.user,
        action: "APPEL_PRESENCES",
        module: "PRESENCES",
        entityId: date,
        details: `Enregistrement des présences du ${date} pour ${saved.length} apprenant(s)`,
      });

      return Response.json({ records: saved });
    }

    // Enregistrement individuel
    const learnerId = Number(body.learnerId);
    const formationId = Number(body.formationId);
    if (!learnerId || !formationId) {
      return Response.json(
        { error: "Apprenant et formation requis." },
        { status: 400 }
      );
    }

    const status = String(body.status || "PRESENT");
    const minutesLate =
      status === "RETARD" ? Math.max(1, Number(body.minutesLate || 10)) : 0;

    const [existing] = await db
      .select()
      .from(learnerAttendance)
      .where(
        and(
          eq(learnerAttendance.learnerId, learnerId),
          eq(learnerAttendance.date, date)
        )
      )
      .limit(1);

    if (existing) {
      const [updated] = await db
        .update(learnerAttendance)
        .set({
          status,
          minutesLate,
          isJustified: Boolean(body.isJustified),
          justification: body.justification
            ? String(body.justification).trim()
            : null,
          recordedBy: auth.user.fullName,
        })
        .where(eq(learnerAttendance.id, existing.id))
        .returning();
      return Response.json({ record: updated });
    }

    const [created] = await db
      .insert(learnerAttendance)
      .values({
        learnerId,
        formationId,
        classGroupId: body.classGroupId ? Number(body.classGroupId) : null,
        date,
        status,
        minutesLate,
        isJustified: Boolean(body.isJustified),
        justification: body.justification
          ? String(body.justification).trim()
          : null,
        recordedBy: auth.user.fullName,
        isDemo: false,
      })
      .returning();

    return Response.json({ record: created }, { status: 201 });
  } catch (error) {
    console.error("Erreur POST attendance:", error);
    return Response.json(
      { error: "Impossible d'enregistrer les présences." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  const auth = await requireApiAuth(["ADMIN", "SECRETARIAT", "ENSEIGNANT"]);
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const id = Number(body.id);
    if (!id) {
      return Response.json({ error: "Identifiant manquant." }, { status: 400 });
    }

    if (auth.user.role === "ENSEIGNANT") {
      const current = await db.select().from(learnerAttendance).where(eq(learnerAttendance.id,id));
      if (!(await mayTrack(auth.user,current))) return deniedClass();
    }
    const [updated] = await db
      .update(learnerAttendance)
      .set({
        isJustified: Boolean(body.isJustified),
        justification: body.justification
          ? String(body.justification).trim()
          : null,
        status: body.status ? String(body.status) : undefined,
        recordedBy: auth.user.fullName,
      })
      .where(eq(learnerAttendance.id, id))
      .returning();

    await logAudit({
      user: auth.user,
      action: "JUSTIFICATION_ABSENCE",
      module: "PRESENCES",
      entityId: id,
      details: `Mise à jour de présence/justification #${id}`,
    });

    return Response.json({ record: updated });
  } catch (error) {
    console.error("Erreur PATCH attendance:", error);
    return Response.json(
      { error: "Impossible de mettre à jour la justification." },
      { status: 500 }
    );
  }
}
