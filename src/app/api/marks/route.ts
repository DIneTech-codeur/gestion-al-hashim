import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { bulletinInfo, bulletinNotes, centerSettings, formations, learners } from "@/db/schema";
import { logAudit, requireApiAuth } from "@/lib/auth";
import { reports } from "@/lib/reports";
import { KINDS, parseSubjects, SUBJECTS, subjectsOf, type Kind } from "@/lib/subjects";
import { teacherScope } from "@/lib/teaching-scope";

const fail = (error: string, status = 400) => Response.json({ error }, { status });

async function open() {
  const auth = await requireApiAuth(["ADMIN", "SECRETARIAT", "ENSEIGNANT"]);
  if (!auth.ok) return { response: auth.response };
  const [settings] = await db.select().from(centerSettings).limit(1);
  const scope = await teacherScope(auth.user);
  return { user: auth.user, year: settings.academicYear, scope };
}

// "" efface la note, sinon un nombre entre 0 et 20.
function parse(value: unknown) {
  const raw = String(value ?? "").trim().replace(",", ".");
  if (!raw) return null;
  const n = Number(raw);
  return n >= 0 && n <= 20 ? n : undefined;
}

export async function GET(request: Request) {
  const access = await open();
  if (!access.user) return access.response;
  const q = new URL(request.url).searchParams;
  const learnerId = Number(q.get("learnerId"));

  if (learnerId) {
    const [l] = await db.select().from(learners).where(eq(learners.id, learnerId)).limit(1);
    if (!l) return fail("Élève introuvable.", 404);
    if (!access.scope.includes(l)) return fail("Cet élève n'est pas dans vos classes.", 403);
    const report = (await reports(access.year, l.formationId, [l.id])).get(l.id);
    const info = await db.select().from(bulletinInfo).where(and(eq(bulletinInfo.learnerId, l.id), eq(bulletinInfo.year, access.year)));
    const [course] = await db.select().from(formations).where(eq(formations.id, l.formationId));
    return Response.json({ report, info, chosen: subjectsOf(l.subjects, course?.subjects), custom: Boolean(l.subjects) });
  }

  // Saisie de classe : une évaluation, une matière.
  const group = await db.select().from(learners).where(and(eq(learners.formationId, Number(q.get("formationId")) || 0), eq(learners.isArchived, false)));
  const [course] = await db.select().from(formations).where(eq(formations.id, Number(q.get("formationId")) || 0));
  const subject = q.get("subject") || "";
  const takes = group.map((l) => ({ ...l, list: subjectsOf(l.subjects, course?.subjects) }));
  const rows = await db.select().from(bulletinNotes).where(and(
    eq(bulletinNotes.year, access.year), eq(bulletinNotes.period, Number(q.get("period")) || 0),
    eq(bulletinNotes.kind, q.get("kind") || ""), eq(bulletinNotes.subject, subject),
  ));
  return Response.json({
    subjects: parseSubjects(course?.subjects),
    // Matières proposées à la saisie : formation + cas particuliers.
    available: parseSubjects([course?.subjects || "", ...takes.flatMap((l) => l.list)].join("|")),
    learners: takes.filter((l) => access.scope.includes(l) && l.list.includes(subject))
      .map((l) => ({ id: l.id, name: `${l.lastName.toUpperCase()} ${l.firstName}`, mark: rows.find((r) => r.learnerId === l.id)?.mark ?? null }))
      .sort((a, b) => a.name.localeCompare(b.name, "fr")),
  });
}

export async function POST(request: Request) {
  const access = await open();
  if (!access.user) return access.response;
  const body = await request.json().catch(() => ({}));
  const period = Number(body.period);
  if (![1, 2, 3].includes(period)) return fail("Trimestre invalide.");

  // Les deux écrans envoient la même liste : élève, évaluation, matière, note.
  const entries: { learnerId: number; kind: Kind; subject: string; mark: number | null }[] = [];
  for (const e of Array.isArray(body.entries) ? body.entries : []) {
    const mark = parse(e.mark);
    if (mark === undefined) return fail("Chaque note doit être entre 0 et 20.");
    if (!KINDS.includes(e.kind) || !SUBJECTS.some((s) => s.name === e.subject)) return fail("Saisie invalide.");
    entries.push({ learnerId: Number(e.learnerId), kind: e.kind, subject: e.subject, mark });
  }
  const ids = [...new Set([...entries.map((e) => e.learnerId), ...(body.learnerId ? [Number(body.learnerId)] : [])])];
  const people = await db.select().from(learners);
  if (ids.some((id) => { const l = people.find((p) => p.id === id); return !l || !access.scope.includes(l); })) {
    return fail("Élève introuvable ou hors de vos classes.", 403);
  }

  for (const { learnerId, kind, subject, mark } of entries) {
    const key = { learnerId, year: access.year, period, kind, subject };
    if (mark === null) {
      await db.delete(bulletinNotes).where(and(eq(bulletinNotes.learnerId, learnerId), eq(bulletinNotes.year, access.year), eq(bulletinNotes.period, period), eq(bulletinNotes.kind, kind), eq(bulletinNotes.subject, subject)));
    } else {
      await db.insert(bulletinNotes).values({ ...key, mark })
        .onConflictDoUpdate({ target: [bulletinNotes.learnerId, bulletinNotes.year, bulletinNotes.period, bulletinNotes.kind, bulletinNotes.subject], set: { mark } });
    }
  }
  if (body.learnerId) {
    const extra = { arabicName: String(body.arabicName || "").trim().slice(0, 80), memorisation: String(body.memorisation || "").trim().slice(0, 60) };
    await db.insert(bulletinInfo).values({ learnerId: Number(body.learnerId), year: access.year, period, ...extra })
      .onConflictDoUpdate({ target: [bulletinInfo.learnerId, bulletinInfo.year, bulletinInfo.period], set: extra });
  }
  await logAudit({ user: access.user, action: "BULLETIN", module: "NOTES", entityId: ids[0] || 0, details: `${entries.length} note(s) du trimestre ${period} enregistrée(s)` });
  return Response.json({ ok: true });
}

// Choix des matières : pour une formation, ou pour un élève (liste vide = comme sa formation).
export async function PUT(request: Request) {
  const auth = await requireApiAuth(["ADMIN", "SECRETARIAT"]);
  if (!auth.ok) return auth.response;
  const body = await request.json().catch(() => ({}));
  const subjects = parseSubjects((Array.isArray(body.subjects) ? body.subjects : []).join("|")).join("|");
  const learnerId = Number(body.learnerId) || 0;
  const id = learnerId || Number(body.formationId) || 0;
  if (learnerId) await db.update(learners).set({ subjects }).where(eq(learners.id, id));
  else await db.update(formations).set({ subjects }).where(eq(formations.id, id));
  await logAudit({ user: auth.user, action: "BULLETIN", module: "NOTES", entityId: id, details: `Matières ${learnerId ? "d'un élève" : "d'une formation"} modifiées` });
  return Response.json({ ok: true });
}
