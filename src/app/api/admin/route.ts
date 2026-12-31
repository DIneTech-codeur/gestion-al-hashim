import { db } from "@/db";
import {
  administrativeDocuments,
  announcements,
  auditLogs,
  boardingIssues,
  boardingMovements,
  centerSettings,
  classGroups,
  dormRooms,
  equipmentIncidents,
  equipments,
  evaluations,
  financialTransactions,
  formations,
  learnerAttendance,
  learners,
  loginLogs,
  mealLogs,
  payments,
  roomAssignments,
  staff,
  staffAttendance,
  users,
} from "@/db/schema";
import { eq } from "drizzle-orm";
import { hashPassword, logAudit, requireApiAuth, validAccountPassword } from "@/lib/auth";
import { purgeAllDemoData, seedDemoDataset } from "@/lib/seed";
import type { UserRole } from "@/lib/permissions";

const VALID_ROLES: UserRole[] = [
  "ADMIN",
  "SECRETARIAT",
  "COMPTABLE",
  "ENSEIGNANT",
];

// Exportation complète de sauvegarde JSON sécurisée
export async function GET() {
  const auth = await requireApiAuth(["ADMIN"]);
  if (!auth.ok) return auth.response;

  try {
    const backup = {
      exportedAt: new Date().toISOString(),
      exportedBy: auth.user.fullName,
      software: "AL-HASHIM MANAGEMENT",
      data: {
        settings: await db.select().from(centerSettings),
        formations: await db.select().from(formations),
        classGroups: await db.select().from(classGroups),
        staff: await db.select().from(staff),
        staffAttendance: await db.select().from(staffAttendance),
        learners: await db.select().from(learners),
        evaluations: await db.select().from(evaluations),
        learnerAttendance: await db.select().from(learnerAttendance),
        payments: await db.select().from(payments),
        financialTransactions: await db.select().from(financialTransactions),
        dormRooms: await db.select().from(dormRooms),
        roomAssignments: await db.select().from(roomAssignments),
        boardingMovements: await db.select().from(boardingMovements),
        mealLogs: await db.select().from(mealLogs),
        boardingIssues: await db.select().from(boardingIssues),
        administrativeDocuments: await db.select().from(administrativeDocuments),
        equipments: await db.select().from(equipments),
        equipmentIncidents: await db.select().from(equipmentIncidents),
        announcements: await db.select().from(announcements),
        auditLogs: await db.select().from(auditLogs),
        loginLogs: await db.select().from(loginLogs),
      },
    };

    await logAudit({
      user: auth.user,
      action: "EXPORT_SAUVEGARDE_COMPLETE",
      module: "PARAMETRES",
      details: "Téléchargement d'une sauvegarde intégrale JSON de la base AL-HASHIM",
    });

    return Response.json(backup);
  } catch (error) {
    console.error("Erreur sauvegarde admin:", error);
    return Response.json(
      { error: "Impossible de générer la sauvegarde." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const auth = await requireApiAuth(["ADMIN"]);
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const action = String(body.action || "CREATE_USER");

    if (action === "PURGE_DEMO") {
      await purgeAllDemoData();
      await logAudit({
        user: auth.user,
        action: "PURGE_DONNEES_DEMO",
        module: "PARAMETRES",
        details:
          "Suppression complète des enregistrements marqués [DÉMO] pour passage en production réelle.",
      });
      return Response.json({ ok: true });
    }

    if (action === "RESTORE_DEMO") {
      await purgeAllDemoData();
      await seedDemoDataset();
      await logAudit({
        user: auth.user,
        action: "CHARGEMENT_DONNEES_DEMO",
        module: "PARAMETRES",
        details: "Chargement du jeu d'essai identifié [DÉMO].",
      });
      return Response.json({ ok: true });
    }

    // Création d'un compte utilisateur
    const username = String(body.username || "").trim().toLowerCase();
    const email = String(body.email || "").trim().toLowerCase();
    const fullName = String(body.fullName || "").trim();
    const password = String(body.password || "");
    const role = String(body.role || "SECRETARIAT") as UserRole;

    if (!username || !email || !fullName || !validAccountPassword(password)) {
      return Response.json(
        {
          error:
            "Veuillez renseigner l'identifiant, l'email, le nom complet et un mot de passe d'au moins 8 caractères.",
        },
        { status: 400 }
      );
    }

    if (!VALID_ROLES.includes(role)) {
      return Response.json({ error: "Rôle invalide." }, { status: 400 });
    }

    const [created] = await db
      .insert(users)
      .values({
        username,
        email,
        passwordHash: hashPassword(password),
        fullName,
        phone: body.phone ? String(body.phone).trim() : null,
        role,
        staffId: body.staffId ? Number(body.staffId) : null,
        isActive: true,
        isDemo: false,
      })
      .returning();

    await logAudit({
      user: auth.user,
      action: "CREATION_UTILISATEUR",
      module: "UTILISATEURS",
      entityId: created.username,
      details: `Création du compte ${created.username} (${created.fullName} — Rôle: ${created.role})`,
    });

    return Response.json(
      {
        user: {
          id: created.id,
          username: created.username,
          email: created.email,
          fullName: created.fullName,
          phone: created.phone,
          role: created.role,
          staffId: created.staffId,
          isActive: created.isActive,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Erreur POST admin:", error);
    return Response.json(
      { error: "Cet identifiant ou cet email existe déjà." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  const auth = await requireApiAuth(["ADMIN"]);
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const entity = String(body.entity || "user");

    if (entity === "settings") {
      const [current] = await db.select().from(centerSettings).limit(1);
      if (!current) {
        return Response.json(
          { error: "Paramètres introuvables." },
          { status: 404 }
        );
      }

      const [updated] = await db
        .update(centerSettings)
        .set({
          centerName:
            body.centerName !== undefined
              ? String(body.centerName).trim()
              : current.centerName,
          shortName:
            body.shortName !== undefined
              ? String(body.shortName).trim()
              : current.shortName,
          city:
            body.city !== undefined ? String(body.city).trim() : current.city,
          country:
            body.country !== undefined
              ? String(body.country).trim()
              : current.country,
          address:
            body.address !== undefined
              ? String(body.address).trim()
              : current.address,
          phone:
            body.phone !== undefined
              ? String(body.phone).trim()
              : current.phone,
          email:
            body.email !== undefined
              ? String(body.email).trim()
              : current.email,
          academicYear:
            body.academicYear !== undefined
              ? String(body.academicYear).trim()
              : current.academicYear,
          directorName:
            body.directorName !== undefined
              ? String(body.directorName).trim()
              : current.directorName,
          registrationFee:
            body.registrationFee !== undefined
              ? Math.max(0, Math.round(Number(body.registrationFee)))
              : current.registrationFee,
          annualTuitionFee:
            body.annualTuitionFee !== undefined
              ? Math.max(0, Math.round(Number(body.annualTuitionFee)))
              : current.annualTuitionFee,
          tranche1Amount:
            body.tranche1Amount !== undefined
              ? Math.max(0, Math.round(Number(body.tranche1Amount)))
              : current.tranche1Amount,
          tranche2Amount:
            body.tranche2Amount !== undefined
              ? Math.max(0, Math.round(Number(body.tranche2Amount)))
              : current.tranche2Amount,
          tranche3Amount:
            body.tranche3Amount !== undefined
              ? Math.max(0, Math.round(Number(body.tranche3Amount)))
              : current.tranche3Amount,
          updatedAt: new Date(),
        })
        .where(eq(centerSettings.id, current.id))
        .returning();

      await logAudit({
        user: auth.user,
        action: "MODIFICATION_PARAMETRES_CENTRE",
        module: "PARAMETRES",
        entityId: updated.id,
        details: `Mise à jour des paramètres généraux / tarifaires du centre (${updated.academicYear})`,
      });

      return Response.json({ settings: updated });
    }

    // Mise à jour d'un compte utilisateur
    const id = Number(body.id);
    if (!id) {
      return Response.json({ error: "Identifiant requis." }, { status: 400 });
    }

    if (id === auth.user.id && body.isActive === false) {
      return Response.json(
        { error: "Vous ne pouvez pas désactiver votre propre compte Administrateur actif." },
        { status: 400 }
      );
    }

    const [existing] = await db
      .select()
      .from(users)
      .where(eq(users.id, id))
      .limit(1);

    if (!existing) {
      return Response.json({ error: "Utilisateur introuvable." }, { status: 404 });
    }

    const updateData: Partial<typeof users.$inferInsert> = {
      fullName:
        body.fullName !== undefined
          ? String(body.fullName).trim()
          : existing.fullName,
      email:
        body.email !== undefined
          ? String(body.email).trim().toLowerCase()
          : existing.email,
      phone:
        body.phone !== undefined
          ? body.phone
            ? String(body.phone).trim()
            : null
          : existing.phone,
      role:
        body.role && VALID_ROLES.includes(body.role)
          ? body.role
          : existing.role,
      staffId:
        body.staffId !== undefined
          ? body.staffId
            ? Number(body.staffId)
            : null
          : existing.staffId,
      isActive:
        body.isActive !== undefined ? Boolean(body.isActive) : existing.isActive,
    };

    if (body.newPassword && validAccountPassword(String(body.newPassword))) {
      updateData.passwordHash = hashPassword(String(body.newPassword));
    }

    const [updated] = await db
      .update(users)
      .set(updateData)
      .where(eq(users.id, id))
      .returning();

    await logAudit({
      user: auth.user,
      action: "MODIFICATION_UTILISATEUR",
      module: "UTILISATEURS",
      entityId: updated.username,
      details: `Mise à jour du compte ${updated.username} (Rôle: ${updated.role}, Actif: ${updated.isActive}${body.newPassword ? ", Mot de passe réinitialisé" : ""})`,
    });

    return Response.json({
      user: {
        id: updated.id,
        username: updated.username,
        email: updated.email,
        fullName: updated.fullName,
        phone: updated.phone,
        role: updated.role,
        staffId: updated.staffId,
        isActive: updated.isActive,
      },
    });
  } catch (error) {
    console.error("Erreur PATCH admin:", error);
    return Response.json(
      { error: "Impossible de modifier cet élément." },
      { status: 500 }
    );
  }
}
