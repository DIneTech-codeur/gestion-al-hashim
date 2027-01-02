import { db } from "@/db";
import { staff, staffAttendance } from "@/db/schema";
import { and, eq } from "drizzle-orm";
import { beninNow, scanResult } from "@/lib/payroll";
import { logAudit, requireApiAuth } from "@/lib/auth";

async function generateStaffCode(year: string): Promise<string> {
  const existing = await db.select({ staffCode: staff.staffCode }).from(staff);
  let maxSeq = 0;
  for (const row of existing) {
    const m = row.staffCode.match(/PERS-\d{4}-(\d+)/);
    if (m) {
      const n = parseInt(m[1], 10);
      if (!Number.isNaN(n) && n > maxSeq) maxSeq = n;
    }
  }
  return `PERS-${year}-${String(maxSeq + 1).padStart(3, "0")}`;
}

export async function POST(request: Request) {
  const auth = await requireApiAuth(["ADMIN"]);
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const entity = String(body.entity || "staff");

    if (entity === "scan") {
      const [person] = await db.select().from(staff).where(eq(staff.staffCode, String(body.code || ""))).limit(1);
      if (!person) return Response.json({ error: "Carte inconnue." }, { status: 404 });
      const name = `${person.firstName} ${person.lastName}`;
      const { date, time } = beninNow();
      const [existing] = await db
        .select()
        .from(staffAttendance)
        .where(and(eq(staffAttendance.staffId, person.id), eq(staffAttendance.date, date)))
        .limit(1);
      if (existing && ["ABSENT", "MISSION", "CONGE", "VACANCES", "FERIE"].includes(existing.status)) {
        return Response.json({ message: `${name} est noté ${existing.status} aujourd'hui. Corrigez avec Pointer Présence.` });
      }

      const saved = existing?.arrivalTime || "";
      const times = saved.includes(",") ? saved.split(",") : [saved, "", "", ""];
      const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
      if (times.some((t) => t && Math.abs(toMin(time) - toMin(t)) < 3)) {
        return Response.json({ message: `${name} : déjà scanné.` });
      }
      // Avant 13h45 : matin. Après : soir.
      const base = toMin(time) < 825 ? 0 : 2;
      const slot = !times[base] ? base : !times[base + 1] ? base + 1 : -1;
      if (slot < 0) return Response.json({ message: `${name} : arrivée et sortie déjà enregistrées.` });
      times[slot] = time;

      const late = scanResult(times.join(",")).late;
      const values = {
        status: late ? "RETARD" : "PRESENT",
        punches: late ? String(late) : null,
        arrivalTime: times.join(","),
        recordedBy: auth.user.fullName,
      };
      if (existing) await db.update(staffAttendance).set(values).where(eq(staffAttendance.id, existing.id));
      else await db.insert(staffAttendance).values({ ...values, staffId: person.id, date, isDemo: false });

      return Response.json({ message: `${name} : ${slot % 2 ? "sortie" : "arrivée"} à ${time}${late ? ` - retard ${late} min` : ""}` });
    }

    if (entity === "leave") {
      const type = String(body.type);
      const from = Date.parse(`${body.from}T12:00:00Z`);
      const to = Date.parse(`${body.to}T12:00:00Z`);
      const count = Math.round((to - from) / 86400_000) + 1;
      if (!["VACANCES", "CONGE", "FERIE", "ANNULER"].includes(type) || !(count >= 1 && count <= 120)) {
        return Response.json({ error: "Période invalide (120 jours maximum)." }, { status: 400 });
      }
      const people = (await db.select().from(staff)).filter((s) =>
        Number(body.staffId) ? s.id === Number(body.staffId) : s.status !== "INACTIF"
      );

      for (const person of people) {
        const rows = await db.select().from(staffAttendance).where(eq(staffAttendance.staffId, person.id));
        for (let i = 0; i < count; i++) {
          const date = new Date(from + i * 86400_000).toISOString().slice(0, 10);
          const row = rows.find((r) => r.date === date);
          if (type === "ANNULER") {
            if (row && ["VACANCES", "CONGE", "FERIE"].includes(row.status)) {
              await db.delete(staffAttendance).where(eq(staffAttendance.id, row.id));
            }
            continue;
          }
          // Un jour déjà scanné (travaillé) n'est jamais écrasé.
          if (row?.arrivalTime?.includes(",")) continue;
          const values = { status: type, arrivalTime: null, punches: null, activitySummary: null, recordedBy: auth.user.fullName };
          if (row) await db.update(staffAttendance).set(values).where(eq(staffAttendance.id, row.id));
          else await db.insert(staffAttendance).values({ ...values, staffId: person.id, date, isDemo: false });
        }
      }

      return Response.json({ message: type === "ANNULER" ? "Période annulée." : "Période enregistrée." });
    }

    if (entity === "attendance") {
      const staffId = Number(body.staffId);
      const date =
        String(body.date || "").trim() || new Date().toISOString().slice(0, 10);
      const status = String(body.status || "PRESENT");

      if (!staffId) {
        return Response.json(
          { error: "Veuillez sélectionner un membre du personnel." },
          { status: 400 }
        );
      }

      const [existing] = await db
        .select()
        .from(staffAttendance)
        .where(
          and(
            eq(staffAttendance.staffId, staffId),
            eq(staffAttendance.date, date)
          )
        )
        .limit(1);

      if (existing) {
        const [updated] = await db
          .update(staffAttendance)
          .set({
            status,
            punches: typeof body.punches === "string" ? body.punches : existing.punches,
            arrivalTime: body.arrivalTime
              ? String(body.arrivalTime).trim()
              : existing.arrivalTime,
            activitySummary:
              typeof body.activitySummary === "string"
                ? body.activitySummary.trim() || null
                : existing.activitySummary,
            recordedBy: auth.user.fullName,
          })
          .where(eq(staffAttendance.id, existing.id))
          .returning();

        return Response.json({ attendance: updated });
      }

      const [created] = await db
        .insert(staffAttendance)
        .values({
          staffId,
          date,
          status,
          punches: typeof body.punches === "string" ? body.punches : null,
          arrivalTime: body.arrivalTime ? String(body.arrivalTime).trim() : null,
          activitySummary: body.activitySummary
            ? String(body.activitySummary).trim()
            : null,
          recordedBy: auth.user.fullName,
          isDemo: false,
        })
        .returning();

      return Response.json({ attendance: created }, { status: 201 });
    }

    const firstName = String(body.firstName || "").trim();
    const lastName = String(body.lastName || "").trim();
    const phone = String(body.phone || "").trim();
    const address = String(body.address || "").trim();
    const specialty = String(body.specialty || "").trim();
    const hireDate =
      String(body.hireDate || "").trim() ||
      new Date().toISOString().slice(0, 10);

    if (!firstName || !lastName || !phone || !address || !specialty) {
      return Response.json(
        { error: "Veuillez remplir toutes les informations obligatoires." },
        { status: 400 }
      );
    }

    const staffCode = await generateStaffCode(hireDate.slice(0, 4) || "2026");

    const [created] = await db
      .insert(staff)
      .values({
        staffCode,
        firstName,
        lastName,
        gender: body.gender === "F" ? "F" : "M",
        staffType: String(body.staffType || "ENSEIGNANT"),
        phone,
        email: body.email ? String(body.email).trim() : null,
        address,
        specialty,
        classIds: body.classIds ? String(body.classIds) : null,
        qualifications: body.qualifications
          ? String(body.qualifications).trim()
          : null,
        hireDate,
        salary: Math.max(0, Math.round(Number(body.salary || 0))),
        status: String(body.status || "ACTIF"),
        notes: body.notes ? String(body.notes).trim() : null,
        isDemo: false,
      })
      .returning();

    await logAudit({
      user: auth.user,
      action: "AJOUT_PERSONNEL",
      module: "PERSONNEL",
      entityId: created.staffCode,
      details: `Création du profil ${created.firstName} ${created.lastName} (${created.staffCode} — ${created.staffType})`,
    });

    return Response.json({ staff: created }, { status: 201 });
  } catch (error) {
    console.error("Erreur POST staff:", error);
    return Response.json(
      { error: "Impossible d'enregistrer ce membre du personnel." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  const auth = await requireApiAuth(["ADMIN"]);
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const id = Number(body.id);
    if (!id) {
      return Response.json({ error: "Identifiant requis." }, { status: 400 });
    }

    const [existing] = await db
      .select()
      .from(staff)
      .where(eq(staff.id, id))
      .limit(1);

    if (!existing) {
      return Response.json({ error: "Profil introuvable." }, { status: 404 });
    }

    const [updated] = await db
      .update(staff)
      .set({
        firstName:
          body.firstName !== undefined
            ? String(body.firstName).trim()
            : existing.firstName,
        lastName:
          body.lastName !== undefined
            ? String(body.lastName).trim()
            : existing.lastName,
        gender:
          body.gender !== undefined
            ? body.gender === "F"
              ? "F"
              : "M"
            : existing.gender,
        staffType:
          body.staffType !== undefined
            ? String(body.staffType)
            : existing.staffType,
        phone:
          body.phone !== undefined ? String(body.phone).trim() : existing.phone,
        email:
          body.email !== undefined
            ? body.email
              ? String(body.email).trim()
              : null
            : existing.email,
        address:
          body.address !== undefined
            ? String(body.address).trim()
            : existing.address,
        classIds: body.classIds !== undefined ? String(body.classIds || "") : existing.classIds,
        specialty:
          body.specialty !== undefined
            ? String(body.specialty).trim()
            : existing.specialty,
        qualifications:
          body.qualifications !== undefined
            ? body.qualifications
              ? String(body.qualifications).trim()
              : null
            : existing.qualifications,
        salary:
          body.salary !== undefined
            ? Math.max(0, Math.round(Number(body.salary)))
            : existing.salary,
        status:
          body.status !== undefined ? String(body.status) : existing.status,
        notes:
          body.notes !== undefined
            ? body.notes
              ? String(body.notes).trim()
              : null
            : existing.notes,
      })
      .where(eq(staff.id, id))
      .returning();

    await logAudit({
      user: auth.user,
      action: "MODIFICATION_PERSONNEL",
      module: "PERSONNEL",
      entityId: updated.staffCode,
      details: `Mise à jour du profil ${updated.firstName} ${updated.lastName} (${updated.status})`,
    });

    return Response.json({ staff: updated });
  } catch (error) {
    console.error("Erreur PATCH staff:", error);
    return Response.json(
      { error: "Erreur lors de la modification." },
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
      .from(staff)
      .where(eq(staff.id, id))
      .limit(1);

    if (existing) {
      await db.delete(staff).where(eq(staff.id, id));
      await logAudit({
        user: auth.user,
        action: "SUPPRESSION_PERSONNEL",
        module: "PERSONNEL",
        entityId: existing.staffCode,
        details: `Suppression du membre du personnel ${existing.firstName} ${existing.lastName} (${existing.staffCode})`,
      });
    }

    return Response.json({ ok: true });
  } catch (error) {
    console.error("Erreur DELETE staff:", error);
    return Response.json(
      { error: "Suppression impossible." },
      { status: 500 }
    );
  }
}
