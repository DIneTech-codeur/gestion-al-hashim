import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { bulletinInfo, bulletinNotes, centerSettings, learners, staff } from "@/db/schema";
import { logAudit, requireApiAuth } from "@/lib/auth";
import { reports } from "@/lib/reports";
import { KINDS, SUBJECTS, type Kind } from "@/lib/subjects";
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

  {
    const [l] = await db.select().from(learners).where(eq(learners.id, learnerId)).limit(1);
    if (!l) return fail("Élève introuvable.", 404);
    if (!access.scope.includes(l)) return fail("Cet élève n'est pas dans vos classes.", 403);
    const report = (await reports(access.year, l.formationId, [l.id])).get(l.id);
    const info = await db.select().from(bulletinInfo).where(and(eq(bulletinInfo.learnerId, l.id), eq(bulletinInfo.year, access.year)));
    return Response.json({ report, info });
  }

}

export async function POST(request: Request) {
  const access = await open();
  if (!access.user) return access.response;
  const body = await request.json().catch(() => ({}));
  const period = Number(body.period);
  if (![1, 2, 3].includes(period)) return fail("Trimestre invalide.");

  // La fiche élève envoie une liste : élève, évaluation, matière, note.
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

  // Un enseignant ne note que ses matières cochées.
  let mine: string[] | null = null;
  if (access.user.role === "ENSEIGNANT") {
    const [me] = access.user.staffId ? await db.select({ specialty: staff.specialty }).from(staff).where(eq(staff.id, access.user.staffId)) : [];
    mine = (me?.specialty || "").split(",").map((x) => x.trim());
  }
  for (const { learnerId, kind, subject, mark } of entries) {
    if (mine && !mine.includes(subject)) return fail(`Vous n'enseignez pas la matière ${subject}.`, 403);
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
