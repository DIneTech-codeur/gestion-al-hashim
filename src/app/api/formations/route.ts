import { deniedClass, mayTrack, teacherScope } from "@/lib/teaching-scope";
import { db } from "@/db";
import { classGroups, evaluations, formations, learners } from "@/db/schema";
import { eq, count as countRows } from "drizzle-orm";
import { logAudit, requireApiAuth } from "@/lib/auth";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const entity = String(body.entity || "formation");

    if (entity === "evaluation") {
      const auth = await requireApiAuth(["ADMIN", "ENSEIGNANT"]);
      if (!auth.ok) return auth.response;

      const learnerId = Number(body.learnerId);
      const formationId = Number(body.formationId);
      const title = String(body.title || "").trim();
      const score = Number(body.score);
      const maxScore = Number(body.maxScore || 20);

      if (!learnerId || !formationId || !title || Number.isNaN(score)) {
        return Response.json(
          { error: "Veuillez renseigner l'apprenant, l'intitulé et la note." },
          { status: 400 }
        );
      }

      if (!(await mayTrack(auth.user, [{learnerId, formationId, classGroupId: body.classGroupId ?? null}]))) return deniedClass();
      const [created] = await db
        .insert(evaluations)
        .values({
          learnerId,
          formationId,
          classGroupId: body.classGroupId ? Number(body.classGroupId) : null,
          title,
          category: String(body.category || "METIER"),
          score: Math.min(maxScore, Math.max(0, score)),
          maxScore,
          appreciation: body.appreciation ? String(body.appreciation).trim() : null,
          evaluationDate:
            String(body.evaluationDate || "").trim() ||
            new Date().toISOString().slice(0, 10),
          recordedBy: auth.user.fullName,
          isDemo: false,
        })
        .returning();

      await logAudit({
        user: auth.user,
        action: "AJOUT_EVALUATION",
        module: "FORMATIONS",
        entityId: created.id,
        details: `Évaluation "${created.title}" enregistrée (${created.score}/${created.maxScore})`,
      });

      return Response.json({ evaluation: created }, { status: 201 });
    }

    if (entity === "classGroup") {
      const auth = await requireApiAuth(["ADMIN", "SECRETARIAT"]);
      if (!auth.ok) return auth.response;

      const name = String(body.name || "").trim();
      const formationId = Number(body.formationId);
      const room = String(body.room || "").trim();
      const schedule = String(body.schedule || "").trim();

      if (!name || !formationId || !room || !schedule) {
        return Response.json(
          { error: "Veuillez renseigner le nom, la formation, la salle et les horaires." },
          { status: 400 }
        );
      }

      const [created] = await db
        .insert(classGroups)
        .values({
          name,
          formationId,
          teacherId: body.teacherId ? Number(body.teacherId) : null,
          quranTeacherId: body.quranTeacherId ? Number(body.quranTeacherId) : null,
          room,
          schedule,
          academicYear: String(body.academicYear || "2025-2026"),
          maxStudents: Math.max(1, Number(body.maxStudents || 25)),
          progressNote: body.progressNote ? String(body.progressNote).trim() : null,
          progressPercent: Math.min(
            100,
            Math.max(0, Number(body.progressPercent || 0))
          ),
          isDemo: false,
        })
        .returning();

      await logAudit({
        user: auth.user,
        action: "CREATION_CLASSE",
        module: "FORMATIONS",
        entityId: created.id,
        details: `Création de la classe/groupe "${created.name}" (${created.room})`,
      });

      return Response.json({ classGroup: created }, { status: 201 });
    }

    // Création d'une formation
    const auth = await requireApiAuth(["ADMIN", "SECRETARIAT"]);
    if (!auth.ok) return auth.response;

    const name = String(body.name || "").trim();
    const code =
      String(body.code || "").trim().toUpperCase() ||
      `FORM-${Date.now().toString().slice(-4)}`;
    const description = String(body.description || "").trim();
    const syllabus = String(body.syllabus || "").trim();

    if (!name || !description || !syllabus) {
      return Response.json(
        { error: "Veuillez renseigner l'intitulé, la description et le programme." },
        { status: 400 }
      );
    }

    const [created] = await db
      .insert(formations)
      .values({
        code,
        name,
        description,
        quranProgram: String(
          body.quranProgram ||
            "Lecture coranique, Tajwid pratique et mémorisation (Hifz)"
        ).trim(),
        durationMonths: Math.max(1, Number(body.durationMonths || 12)),
        annualFee: Math.max(0, Number(body.annualFee || 350000)),
        leadTeacherId: body.leadTeacherId ? Number(body.leadTeacherId) : null,
        capacity: Math.max(1, Number(body.capacity || 25)),
        syllabus,
        progressPercent: Math.min(
          100,
          Math.max(0, Number(body.progressPercent || 0))
        ),
        isActive: body.isActive !== false,
        isDemo: false,
      })
      .returning();

    await logAudit({
      user: auth.user,
      action: "CREATION_FORMATION",
      module: "FORMATIONS",
      entityId: created.code,
      details: `Création de la formation "${created.name}" (${created.code})`,
    });

    return Response.json({ formation: created }, { status: 201 });
  } catch (error) {
    console.error("Erreur POST formations:", error);
    return Response.json(
      { error: "Impossible d'enregistrer cet élément pédagogique." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const body = await request.json();
    const entity = String(body.entity || "formation");
    const id = Number(body.id);

    if (!id) {
      return Response.json({ error: "Identifiant manquant." }, { status: 400 });
    }

    if (entity === "classGroup") {
      const auth = await requireApiAuth(["ADMIN", "SECRETARIAT", "ENSEIGNANT"]);
      if (!auth.ok) return auth.response;

      const [existing] = await db
        .select()
        .from(classGroups)
        .where(eq(classGroups.id, id))
        .limit(1);
      if (!existing) {
        return Response.json({ error: "Classe introuvable." }, { status: 404 });
      }

      // Un enseignant peut mettre à jour le suivi de progression de sa classe
      if (auth.user.role === "ENSEIGNANT") {
        if (!(await teacherScope(auth.user)).classIds.has(id)) return deniedClass();
        const [updated] = await db
          .update(classGroups)
          .set({
            progressPercent:
              body.progressPercent !== undefined
                ? Math.min(100, Math.max(0, Number(body.progressPercent)))
                : existing.progressPercent,
            progressNote:
              body.progressNote !== undefined
                ? String(body.progressNote).trim()
                : existing.progressNote,
          })
          .where(eq(classGroups.id, id))
          .returning();

        await logAudit({
          user: auth.user,
          action: "PROGRESSION_CLASSE",
          module: "FORMATIONS",
          entityId: id,
          details: `Progression de "${updated.name}" mise à jour à ${updated.progressPercent}%`,
        });

        return Response.json({ classGroup: updated });
      }

      const [updated] = await db
        .update(classGroups)
        .set({
          name: body.name !== undefined ? String(body.name).trim() : existing.name,
          formationId:
            body.formationId !== undefined
              ? Number(body.formationId)
              : existing.formationId,
          teacherId:
            body.teacherId !== undefined
              ? body.teacherId
                ? Number(body.teacherId)
                : null
              : existing.teacherId,
          quranTeacherId:
            body.quranTeacherId !== undefined
              ? body.quranTeacherId
                ? Number(body.quranTeacherId)
                : null
              : existing.quranTeacherId,
          room: body.room !== undefined ? String(body.room).trim() : existing.room,
          schedule:
            body.schedule !== undefined
              ? String(body.schedule).trim()
              : existing.schedule,
          maxStudents:
            body.maxStudents !== undefined
              ? Math.max(1, Number(body.maxStudents))
              : existing.maxStudents,
          progressNote:
            body.progressNote !== undefined
              ? String(body.progressNote).trim()
              : existing.progressNote,
          progressPercent:
            body.progressPercent !== undefined
              ? Math.min(100, Math.max(0, Number(body.progressPercent)))
              : existing.progressPercent,
        })
        .where(eq(classGroups.id, id))
        .returning();

      await logAudit({
        user: auth.user,
        action: "MODIFICATION_CLASSE",
        module: "FORMATIONS",
        entityId: id,
        details: `Mise à jour de la classe "${updated.name}"`,
      });

      return Response.json({ classGroup: updated });
    }

    // Mise à jour d'une formation
    const auth = await requireApiAuth(["ADMIN", "SECRETARIAT", "ENSEIGNANT"]);
    if (!auth.ok) return auth.response;

    const [existing] = await db
      .select()
      .from(formations)
      .where(eq(formations.id, id))
      .limit(1);

    if (!existing) {
      return Response.json({ error: "Formation introuvable." }, { status: 404 });
    }

    if (auth.user.role === "ENSEIGNANT") {
      if (!(await teacherScope(auth.user)).courseIds.has(id)) return deniedClass();
      const [updated] = await db
        .update(formations)
        .set({
          progressPercent:
            body.progressPercent !== undefined
              ? Math.min(100, Math.max(0, Number(body.progressPercent)))
              : existing.progressPercent,
          syllabus:
            body.syllabus !== undefined
              ? String(body.syllabus).trim()
              : existing.syllabus,
        })
        .where(eq(formations.id, id))
        .returning();

      return Response.json({ formation: updated });
    }

    const [updated] = await db
      .update(formations)
      .set({
        name: body.name !== undefined ? String(body.name).trim() : existing.name,
        description:
          body.description !== undefined
            ? String(body.description).trim()
            : existing.description,
        quranProgram:
          body.quranProgram !== undefined
            ? String(body.quranProgram).trim()
            : existing.quranProgram,
        durationMonths:
          body.durationMonths !== undefined
            ? Math.max(1, Number(body.durationMonths))
            : existing.durationMonths,
        annualFee:
          body.annualFee !== undefined && auth.user.role === "ADMIN"
            ? Math.max(0, Number(body.annualFee))
            : existing.annualFee,
        leadTeacherId:
          body.leadTeacherId !== undefined
            ? body.leadTeacherId
              ? Number(body.leadTeacherId)
              : null
            : existing.leadTeacherId,
        capacity:
          body.capacity !== undefined
            ? Math.max(1, Number(body.capacity))
            : existing.capacity,
        syllabus:
          body.syllabus !== undefined
            ? String(body.syllabus).trim()
            : existing.syllabus,
        progressPercent:
          body.progressPercent !== undefined
            ? Math.min(100, Math.max(0, Number(body.progressPercent)))
            : existing.progressPercent,
        isActive:
          body.isActive !== undefined ? Boolean(body.isActive) : existing.isActive,
      })
      .where(eq(formations.id, id))
      .returning();

    await logAudit({
      user: auth.user,
      action: "MODIFICATION_FORMATION",
      module: "FORMATIONS",
      entityId: updated.code,
      details: `Mise à jour de la formation "${updated.name}"`,
    });

    return Response.json({ formation: updated });
  } catch (error) {
    console.error("Erreur PATCH formations:", error);
    return Response.json(
      { error: "Impossible de modifier cet élément." },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  const auth = await requireApiAuth(["ADMIN", "ENSEIGNANT"]);
  if (!auth.ok) return auth.response;

  try {
    const { searchParams } = new URL(request.url);
    const entity = String(searchParams.get("entity") || "formation");
    const id = Number(searchParams.get("id"));
    if (!id) {
      return Response.json({ error: "Identifiant requis." }, { status: 400 });
    }

    if (entity === "evaluation") {
      if (auth.user.role === "ENSEIGNANT") {
        const existing = await db.select().from(evaluations).where(eq(evaluations.id, id));
        if (!(await mayTrack(auth.user, existing))) return deniedClass();
      }
      await db.delete(evaluations).where(eq(evaluations.id, id));
      await logAudit({
        user: auth.user,
        action: "SUPPRESSION_EVALUATION",
        module: "FORMATIONS",
        entityId: id,
        details: `Suppression de l'évaluation #${id}`,
      });
      return Response.json({ ok: true });
    }

    if (auth.user.role !== "ADMIN") {
      return Response.json(
        { error: "Seul l'Administrateur peut supprimer une classe ou formation." },
        { status: 403 }
      );
    }

    if (entity === "classGroup") {
      await db.delete(classGroups).where(eq(classGroups.id, id));
      await logAudit({
        user: auth.user,
        action: "SUPPRESSION_CLASSE",
        module: "FORMATIONS",
        entityId: id,
        details: `Suppression de la classe #${id}`,
      });
      return Response.json({ ok: true });
    }

    const [{ count }] = await db
      .select({ count: countRows() })
      .from(learners)
      .where(eq(learners.formationId, id));

    if (count > 0) {
      return Response.json(
        {
          error: `Impossible de supprimer cette formation : ${count} apprenant(s) y sont inscrits. Désactivez-la plutôt.`,
        },
        { status: 409 }
      );
    }

    await db.delete(formations).where(eq(formations.id, id));
    await logAudit({
      user: auth.user,
      action: "SUPPRESSION_FORMATION",
      module: "FORMATIONS",
      entityId: id,
      details: `Suppression de la formation #${id}`,
    });

    return Response.json({ ok: true });
  } catch (error) {
    console.error("Erreur DELETE formations:", error);
    return Response.json(
      { error: "Suppression impossible." },
      { status: 500 }
    );
  }
}
