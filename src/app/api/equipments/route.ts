import { db } from "@/db";
import { equipmentIncidents, equipments } from "@/db/schema";
import { eq } from "drizzle-orm";
import { logAudit, requireApiAuth } from "@/lib/auth";

async function generateInventoryCode(category: string): Promise<string> {
  const prefix = category.slice(0, 3).toUpperCase();
  const existing = await db
    .select({ inventoryCode: equipments.inventoryCode })
    .from(equipments);
  const next = String(existing.length + 1).padStart(3, "0");
  return `EQP-${prefix}-${next}`;
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const entity = String(body.entity || "equipment");

    if (entity === "incident") {
      // Les enseignants, le secrétariat et l'admin peuvent signaler une dégradation/panne
      const auth = await requireApiAuth([
        "ADMIN",
        "SECRETARIAT",
        "ENSEIGNANT",
      ]);
      if (!auth.ok) return auth.response;

      const equipmentId = Number(body.equipmentId);
      const description = String(body.description || "").trim();
      const quantityAffected = Math.max(1, Number(body.quantityAffected || 1));
      const incidentType = String(body.incidentType || "PANNE");

      if (!equipmentId || !description) {
        return Response.json(
          { error: "Veuillez sélectionner l'équipement et décrire l'incident." },
          { status: 400 }
        );
      }

      const [eqItem] = await db
        .select()
        .from(equipments)
        .where(eq(equipments.id, equipmentId))
        .limit(1);

      if (!eqItem) {
        return Response.json(
          { error: "Équipement introuvable." },
          { status: 404 }
        );
      }

      const [created] = await db
        .insert(equipmentIncidents)
        .values({
          equipmentId,
          incidentDate:
            String(body.incidentDate || "").trim() ||
            new Date().toISOString().slice(0, 10),
          incidentType,
          quantityAffected,
          description,
          repairCost: Math.max(0, Math.round(Number(body.repairCost || 0))),
          status: "SIGNALE",
          reportedBy: auth.user.fullName,
          isDemo: false,
        })
        .returning();

      // Mise à jour automatique des quantités disponibles/endommagées
      const newDamaged = Math.min(
        eqItem.totalQuantity,
        eqItem.damagedQuantity + quantityAffected
      );
      const newAvailable = Math.max(0, eqItem.totalQuantity - newDamaged);
      await db
        .update(equipments)
        .set({
          damagedQuantity: newDamaged,
          availableQuantity: newAvailable,
          condition: newAvailable === 0 ? "EN_PANNE" : eqItem.condition,
        })
        .where(eq(equipments.id, equipmentId));

      await logAudit({
        user: auth.user,
        action: "SIGNALEMENT_MATERIEL",
        module: "EQUIPEMENTS",
        entityId: eqItem.inventoryCode,
        details: `${incidentType} sur ${eqItem.name} (Qté: ${quantityAffected}) — ${description}`,
      });

      return Response.json({ incident: created }, { status: 201 });
    }

    // Ajout d'un nouvel équipement à l'inventaire
    const auth = await requireApiAuth(["ADMIN", "SECRETARIAT"]);
    if (!auth.ok) return auth.response;

    const name = String(body.name || "").trim();
    const category = String(body.category || "INFORMATIQUE");
    const location = String(body.location || "").trim();
    const totalQuantity = Math.max(1, Number(body.totalQuantity || 1));

    if (!name || !location) {
      return Response.json(
        { error: "Veuillez renseigner la désignation et l'emplacement." },
        { status: 400 }
      );
    }

    const inventoryCode =
      String(body.inventoryCode || "").trim().toUpperCase() ||
      (await generateInventoryCode(category));

    const damagedQuantity = Math.min(
      totalQuantity,
      Math.max(0, Number(body.damagedQuantity || 0))
    );
    const availableQuantity = Math.max(0, totalQuantity - damagedQuantity);

    const [created] = await db
      .insert(equipments)
      .values({
        inventoryCode,
        name,
        category,
        formationId: body.formationId ? Number(body.formationId) : null,
        totalQuantity,
        availableQuantity,
        damagedQuantity,
        condition: String(body.condition || "BON_ETAT"),
        location,
        acquisitionDate: body.acquisitionDate
          ? String(body.acquisitionDate).trim()
          : new Date().toISOString().slice(0, 10),
        unitValue: Math.max(0, Math.round(Number(body.unitValue || 0))),
        notes: body.notes ? String(body.notes).trim() : null,
        isDemo: false,
      })
      .returning();

    await logAudit({
      user: auth.user,
      action: "AJOUT_EQUIPEMENT",
      module: "EQUIPEMENTS",
      entityId: created.inventoryCode,
      details: `Ajout à l'inventaire : ${created.name} (${created.inventoryCode}, Qté: ${created.totalQuantity})`,
    });

    return Response.json({ equipment: created }, { status: 201 });
  } catch (error) {
    console.error("Erreur POST equipments:", error);
    return Response.json(
      { error: "Impossible d'enregistrer cet équipement." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  const auth = await requireApiAuth(["ADMIN", "SECRETARIAT"]);
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const entity = String(body.entity || "equipment");
    const id = Number(body.id);
    if (!id) {
      return Response.json({ error: "Identifiant manquant." }, { status: 400 });
    }

    if (entity === "incident") {
      const [existingIncident] = await db
        .select()
        .from(equipmentIncidents)
        .where(eq(equipmentIncidents.id, id))
        .limit(1);

      if (!existingIncident) {
        return Response.json({ error: "Incident introuvable." }, { status: 404 });
      }

      const newStatus = String(body.status || "REPARE");
      const [updatedIncident] = await db
        .update(equipmentIncidents)
        .set({
          status: newStatus,
          repairCost:
            body.repairCost !== undefined
              ? Math.max(0, Math.round(Number(body.repairCost)))
              : existingIncident.repairCost,
          resolvedDate:
            newStatus === "REPARE"
              ? new Date().toISOString().slice(0, 10)
              : null,
        })
        .where(eq(equipmentIncidents.id, id))
        .returning();

      // Si réparé et n'était pas déjà réparé : remettre en disponibilité la quantité affectée
      if (newStatus === "REPARE" && existingIncident.status !== "REPARE") {
        const [eqItem] = await db
          .select()
          .from(equipments)
          .where(eq(equipments.id, existingIncident.equipmentId))
          .limit(1);

        if (eqItem) {
          const newDamaged = Math.max(
            0,
            eqItem.damagedQuantity - existingIncident.quantityAffected
          );
          const newAvailable = Math.min(
            eqItem.totalQuantity,
            eqItem.totalQuantity - newDamaged
          );
          await db
            .update(equipments)
            .set({
              damagedQuantity: newDamaged,
              availableQuantity: newAvailable,
              condition: newDamaged === 0 ? "BON_ETAT" : eqItem.condition,
            })
            .where(eq(equipments.id, eqItem.id));
        }
      }

      await logAudit({
        user: auth.user,
        action: "SUIVI_REPARATION",
        module: "EQUIPEMENTS",
        entityId: id,
        details: `Statut incident #${id} passé à ${newStatus}`,
      });

      return Response.json({ incident: updatedIncident });
    }

    const [existing] = await db
      .select()
      .from(equipments)
      .where(eq(equipments.id, id))
      .limit(1);

    if (!existing) {
      return Response.json({ error: "Équipement introuvable." }, { status: 404 });
    }

    const totalQuantity =
      body.totalQuantity !== undefined
        ? Math.max(1, Number(body.totalQuantity))
        : existing.totalQuantity;
    const damagedQuantity =
      body.damagedQuantity !== undefined
        ? Math.min(totalQuantity, Math.max(0, Number(body.damagedQuantity)))
        : existing.damagedQuantity;
    const availableQuantity = Math.max(0, totalQuantity - damagedQuantity);

    const [updated] = await db
      .update(equipments)
      .set({
        name: body.name !== undefined ? String(body.name).trim() : existing.name,
        category:
          body.category !== undefined ? String(body.category) : existing.category,
        formationId:
          body.formationId !== undefined
            ? body.formationId
              ? Number(body.formationId)
              : null
            : existing.formationId,
        totalQuantity,
        damagedQuantity,
        availableQuantity,
        condition:
          body.condition !== undefined ? String(body.condition) : existing.condition,
        location:
          body.location !== undefined
            ? String(body.location).trim()
            : existing.location,
        unitValue:
          body.unitValue !== undefined
            ? Math.max(0, Math.round(Number(body.unitValue)))
            : existing.unitValue,
        notes:
          body.notes !== undefined
            ? body.notes
              ? String(body.notes).trim()
              : null
            : existing.notes,
      })
      .where(eq(equipments.id, id))
      .returning();

    await logAudit({
      user: auth.user,
      action: "MODIFICATION_EQUIPEMENT",
      module: "EQUIPEMENTS",
      entityId: updated.inventoryCode,
      details: `Mise à jour inventaire ${updated.name} (Dispo: ${updated.availableQuantity}/${updated.totalQuantity})`,
    });

    return Response.json({ equipment: updated });
  } catch (error) {
    console.error("Erreur PATCH equipments:", error);
    return Response.json(
      { error: "Impossible de modifier l'équipement." },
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
      .from(equipments)
      .where(eq(equipments.id, id))
      .limit(1);

    if (existing) {
      await db.delete(equipments).where(eq(equipments.id, id));
      await logAudit({
        user: auth.user,
        action: "SUPPRESSION_EQUIPEMENT",
        module: "EQUIPEMENTS",
        entityId: existing.inventoryCode,
        details: `Retrait de l'inventaire : ${existing.name} (${existing.inventoryCode})`,
      });
    }

    return Response.json({ ok: true });
  } catch (error) {
    console.error("Erreur DELETE equipments:", error);
    return Response.json(
      { error: "Impossible de supprimer cet équipement." },
      { status: 500 }
    );
  }
}
