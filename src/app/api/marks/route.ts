import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { bulletinInfo, bulletinMarks, centerSettings, learners } from "@/db/schema";
import { logAudit, requireApiAuth } from "@/lib/auth";
import { SUBJECTS } from "@/lib/subjects";
import { teacherScope } from "@/lib/teaching-scope";

async function open(learnerId: number) {
  const auth = await requireApiAuth(["ADMIN", "SECRETARIAT", "ENSEIGNANT"]);
  if (!auth.ok) return { response: auth.response };
  const [l] = await db.select().from(learners).where(eq(learners.id, learnerId || 0)).limit(1);
  if (!l) return { response: Response.json({ error: "Élève introuvable." }, { status: 404 }) };
  if (auth.user.role === "ENSEIGNANT" && !(await teacherScope(auth.user)).includes(l)) {
    return { response: Response.json({ error: "Cet élève n'est pas dans vos classes." }, { status: 403 }) };
  }
  const [settings] = await db.select().from(centerSettings).limit(1);
  return { user: auth.user, year: settings.academicYear };
}

export async function GET(request: Request) {
  const learnerId = Number(new URL(request.url).searchParams.get("learnerId"));
  const access = await open(learnerId);
  if (!access.user) return access.response;
  const rows = await db.select().from(bulletinMarks).where(and(eq(bulletinMarks.learnerId, learnerId), eq(bulletinMarks.year, access.year)));
  const info = await db.select().from(bulletinInfo).where(and(eq(bulletinInfo.learnerId, learnerId), eq(bulletinInfo.year, access.year)));
  return Response.json({ rows, info });
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  const learnerId = Number(body.learnerId);
  const access = await open(learnerId);
  if (!access.user) return access.response;
  const period = Number(body.period);
  if (![1, 2].includes(period)) return Response.json({ error: "Semestre invalide." }, { status: 400 });
  const entries = SUBJECTS.map(({ name: subject }) => ({ subject, raw: String(body.marks?.[subject] ?? "").trim().replace(",", ".") }));
  if (entries.some((e) => e.raw && !(Number(e.raw) >= 0 && Number(e.raw) <= 20))) {
    return Response.json({ error: "Chaque note doit être entre 0 et 20." }, { status: 400 });
  }
  // Une case vide efface la note.
  for (const { subject, raw } of entries) {
    const where = and(eq(bulletinMarks.learnerId, learnerId), eq(bulletinMarks.year, access.year), eq(bulletinMarks.period, period), eq(bulletinMarks.subject, subject));
    if (!raw) await db.delete(bulletinMarks).where(where);
    else await db.insert(bulletinMarks).values({ learnerId, year: access.year, period, subject, mark: Number(raw) })
      .onConflictDoUpdate({ target: [bulletinMarks.learnerId, bulletinMarks.year, bulletinMarks.period, bulletinMarks.subject], set: { mark: Number(raw) } });
  }
  const extra = { arabicName: String(body.arabicName || "").trim().slice(0, 80), memorisation: String(body.memorisation || "").trim().slice(0, 60) };
  await db.insert(bulletinInfo).values({ learnerId, year: access.year, period, ...extra })
    .onConflictDoUpdate({ target: [bulletinInfo.learnerId, bulletinInfo.year, bulletinInfo.period], set: extra });
  await logAudit({ user: access.user, action: "BULLETIN", module: "NOTES", entityId: learnerId, details: `Notes du semestre ${period} enregistrées` });
  return Response.json({ ok: true });
}
