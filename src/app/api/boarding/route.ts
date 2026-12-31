import { db } from "@/db";
import {
  boardingIssues,
  boardingMovements,
  dormRooms,
  learners,
  mealLogs,
  roomAssignments,
} from "@/db/schema";
import { and, eq, count as countRows } from "drizzle-orm";
import { logAudit, requireApiAuth } from "@/lib/auth";

export async function POST(request: Request) {
  const auth = await requireApiAuth(["ADMIN", "SECRETARIAT"]);
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const entity = String(body.entity || "room");

    if (entity === "room") {
      const roomNumber = String(body.roomNumber || "")
        .trim()
        .toUpperCase();
      const building = String(body.building || "").trim();
      const capacity = Math.max(1, Number(body.capacity || 6));
      if (!roomNumber || !building) {
        return Response.json(
          { error: "Veuillez renseigner le numéro de chambre et le pavillon." },
          { status: 400 }
        );
      }

      const [created] = await db
        .insert(dormRooms)
        .values({
          roomNumber,
          building,
          gender: body.gender === "F" ? "F" : "M",
          capacity,
          status: String(body.status || "DISPONIBLE"),
          equipmentNotes: body.equipmentNotes
            ? String(body.equipmentNotes).trim()
            : null,
          isDemo: false,
        })
        .returning();

      await logAudit({
        user: auth.user,
        action: "CREATION_CHAMBRE",
        module: "HEBERGEMENT",
        entityId: created.roomNumber,
        details: `Création chambre ${created.roomNumber} (${created.building}, capacité ${created.capacity})`,
      });

      return Response.json({ room: created }, { status: 201 });
    }

    if (entity === "assignment") {
      const roomId = Number(body.roomId);
      const learnerId = Number(body.learnerId);
      const bedNumber = String(body.bedNumber || "").trim();
      const startDate =
        String(body.startDate || "").trim() ||
        new Date().toISOString().slice(0, 10);

      if (!roomId || !learnerId || !bedNumber) {
        return Response.json(
          { error: "Chambre, apprenant et numéro de lit obligatoires." },
          { status: 400 }
        );
      }

      const [room] = await db
        .select()
        .from(dormRooms)
        .where(eq(dormRooms.id, roomId))
        .limit(1);
      const [learner] = await db
        .select()
        .from(learners)
        .where(eq(learners.id, learnerId))
        .limit(1);

      if (!room || !learner) {
        return Response.json(
          { error: "Chambre ou apprenant introuvable." },
          { status: 404 }
        );
      }

      if (room.gender !== learner.gender) {
        return Response.json(
          {
            error: `Incompatibilité de pavillon : la chambre ${room.roomNumber} est réservée aux ${room.gender === "F" ? "filles" : "garçons"}.`,
          },
          { status: 400 }
        );
      }

      const [{ activeCount }] = await db
        .select({ activeCount: countRows() })
        .from(roomAssignments)
        .where(
          and(
            eq(roomAssignments.roomId, roomId),
            eq(roomAssignments.isActive, true)
          )
        );

      if (activeCount >= room.capacity) {
        return Response.json(
          {
            error: `La chambre ${room.roomNumber} a atteint sa capacité maximale (${room.capacity} occupants).`,
          },
          { status: 409 }
        );
      }

      // Clôturer toute affectation active antérieure pour cet apprenant (historique préservé)
      await db
        .update(roomAssignments)
        .set({ isActive: false, endDate: startDate })
        .where(
          and(
            eq(roomAssignments.learnerId, learnerId),
            eq(roomAssignments.isActive, true)
          )
        );

      await db
        .update(learners)
        .set({ needsBoarding: true })
        .where(eq(learners.id, learnerId));

      const [created] = await db
        .insert(roomAssignments)
        .values({
          roomId,
          learnerId,
          bedNumber,
          startDate,
          isActive: true,
          notes: body.notes ? String(body.notes).trim() : null,
          assignedBy: auth.user.fullName,
          isDemo: false,
        })
        .returning();

      if (activeCount + 1 >= room.capacity) {
        await db
          .update(dormRooms)
          .set({ status: "COMPLET" })
          .where(eq(dormRooms.id, roomId));
      }

      await logAudit({
        user: auth.user,
        action: "ATTRIBUTION_CHAMBRE",
        module: "HEBERGEMENT",
        entityId: room.roomNumber,
        details: `Attribution ${room.roomNumber} (${bedNumber}) à ${learner.firstName} ${learner.lastName}`,
      });

      return Response.json({ assignment: created }, { status: 201 });
    }

    if (entity === "movement") {
      const learnerId = Number(body.learnerId);
      const movementType = body.movementType === "ENTREE" ? "ENTREE" : "SORTIE";
      const destinationOrOrigin = String(body.destinationOrOrigin || "").trim();
      const reason = String(body.reason || "").trim();

      if (!learnerId || !destinationOrOrigin || !reason) {
        return Response.json(
          { error: "Veuillez renseigner l'interne, le lieu et le motif." },
          { status: 400 }
        );
      }

      const [created] = await db
        .insert(boardingMovements)
        .values({
          learnerId,
          movementType,
          movementDate:
            String(body.movementDate || "").trim() ||
            new Date().toISOString().slice(0, 10),
          movementTime:
            String(body.movementTime || "").trim() ||
            new Date().toTimeString().slice(0, 5),
          destinationOrOrigin,
          reason,
          authorizedBy: auth.user.fullName,
          returnedAt: body.returnedAt ? String(body.returnedAt).trim() : null,
          isDemo: false,
        })
        .returning();

      return Response.json({ movement: created }, { status: 201 });
    }

    if (entity === "meal") {
      const mealDate =
        String(body.mealDate || "").trim() ||
        new Date().toISOString().slice(0, 10);
      const mealType = String(body.mealType || "DEJEUNER");
      const menu = String(body.menu || "").trim();
      const servingsCount = Math.max(1, Number(body.servingsCount || 1));

      if (!menu) {
        return Response.json(
          { error: "Veuillez décrire le menu servi." },
          { status: 400 }
        );
      }

      const [created] = await db
        .insert(mealLogs)
        .values({
          mealDate,
          mealType,
          menu,
          servingsCount,
          costEstimate: Math.max(0, Math.round(Number(body.costEstimate || 0))),
          observations: body.observations
            ? String(body.observations).trim()
            : null,
          recordedBy: auth.user.fullName,
          isDemo: false,
        })
        .returning();

      return Response.json({ meal: created }, { status: 201 });
    }

    if (entity === "issue") {
      const title = String(body.title || "").trim();
      const description = String(body.description || "").trim();
      if (!title || !description) {
        return Response.json(
          { error: "Veuillez renseigner le titre et la description du problème." },
          { status: 400 }
        );
      }

      const [created] = await db
        .insert(boardingIssues)
        .values({
          roomId: body.roomId ? Number(body.roomId) : null,
          title,
          description,
          priority: String(body.priority || "MOYENNE"),
          status: "OUVERT",
          reportedBy: auth.user.fullName,
          isDemo: false,
        })
        .returning();

      await logAudit({
        user: auth.user,
        action: "SIGNALEMENT_HEBERGEMENT",
        module: "HEBERGEMENT",
        entityId: created.id,
        details: `Signalement : ${created.title} (${created.priority})`,
      });

      return Response.json({ issue: created }, { status: 201 });
    }

    return Response.json({ error: "Entité inconnue." }, { status: 400 });
  } catch (error) {
    console.error("Erreur POST boarding:", error);
    return Response.json(
      { error: "Erreur lors de l'opération d'hébergement." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  const auth = await requireApiAuth(["ADMIN", "SECRETARIAT"]);
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const entity = String(body.entity || "issue");
    const id = Number(body.id);
    if (!id) {
      return Response.json({ error: "Identifiant requis." }, { status: 400 });
    }

    if (entity === "releaseAssignment") {
      const endDate = new Date().toISOString().slice(0, 10);
      const [updated] = await db
        .update(roomAssignments)
        .set({ isActive: false, endDate })
        .where(eq(roomAssignments.id, id))
        .returning();

      if (updated) {
        await db
          .update(dormRooms)
          .set({ status: "DISPONIBLE" })
          .where(eq(dormRooms.id, updated.roomId));
      }

      await logAudit({
        user: auth.user,
        action: "LIBERATION_LIT",
        module: "HEBERGEMENT",
        entityId: id,
        details: `Libération de l'affectation d'hébergement #${id}`,
      });

      return Response.json({ assignment: updated });
    }

    if (entity === "movementReturn") {
      const returnedAt =
        String(body.returnedAt || "").trim() ||
        new Date().toTimeString().slice(0, 5);
      const [updated] = await db
        .update(boardingMovements)
        .set({ returnedAt })
        .where(eq(boardingMovements.id, id))
        .returning();
      return Response.json({ movement: updated });
    }

    if (entity === "issue") {
      const status = String(body.status || "RESOLU");
      const [updated] = await db
        .update(boardingIssues)
        .set({
          status,
          resolutionNotes: body.resolutionNotes
            ? String(body.resolutionNotes).trim()
            : null,
          resolvedAt:
            status === "RESOLU" ? new Date().toISOString().slice(0, 10) : null,
        })
        .where(eq(boardingIssues.id, id))
        .returning();

      return Response.json({ issue: updated });
    }

    if (entity === "room") {
      const [updated] = await db
        .update(dormRooms)
        .set({
          capacity: body.capacity
            ? Math.max(1, Number(body.capacity))
            : undefined,
          status: body.status ? String(body.status) : undefined,
          equipmentNotes:
            body.equipmentNotes !== undefined
              ? String(body.equipmentNotes).trim()
              : undefined,
        })
        .where(eq(dormRooms.id, id))
        .returning();

      return Response.json({ room: updated });
    }

    return Response.json({ error: "Opération non reconnue." }, { status: 400 });
  } catch (error) {
    console.error("Erreur PATCH boarding:", error);
    return Response.json(
      { error: "Impossible de mettre à jour cet enregistrement." },
      { status: 500 }
    );
  }
}
