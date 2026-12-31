import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { learners, quranProgress } from "@/db/schema";
import { logAudit, requireApiAuth } from "@/lib/auth";
import { teacherScope } from "@/lib/teaching-scope";

async function open(request: Request, learnerId: number) {
  const auth = await requireApiAuth(["ADMIN", "SECRETARIAT", "ENSEIGNANT"]);
  if (!auth.ok) return { response: auth.response };
  if (!Number.isInteger(learnerId) || learnerId <= 0) return { response: Response.json({ error: "Élève invalide." }, { status: 400 }) };
  const [l] = await db.select().from(learners).where(eq(learners.id, learnerId)).limit(1);
  if (!l) return { response: Response.json({ error: "Élève introuvable." }, { status: 404 }) };
  if (auth.user.role === "ENSEIGNANT" && !(await teacherScope(auth.user)).includes(l)) {
    return { response: Response.json({ error: "Cet élève n'est pas dans vos classes." }, { status: 403 }) };
  }
  return { user: auth.user };
}

export async function GET(request: Request) {
  const learnerId = Number(new URL(request.url).searchParams.get("learnerId"));
  const access = await open(request, learnerId);
  if (!access.user) return access.response;
  const rows = await db.select().from(quranProgress).where(eq(quranProgress.learnerId, learnerId)).orderBy(desc(quranProgress.date), desc(quranProgress.id));
  return Response.json({ rows });
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  const learnerId = Number(body.learnerId);
  const access = await open(request, learnerId);
  if (!access.user) return access.response;
  const surah = String(body.surah || "").trim().slice(0, 80);
  const date = String(body.date || "");
  const hizb = body.hizb ? Number(body.hizb) : null;
  if (!surah || !/^\d{4}-\d{2}-\d{2}$/.test(date) || (hizb !== null && !(Number.isInteger(hizb) && hizb >= 1 && hizb <= 60))) {
    return Response.json({ error: "Sourate, date ou hizb (1 à 60) invalide." }, { status: 400 });
  }
  await db.insert(quranProgress).values({
    learnerId, date, hizb, surah,
    type: body.type === "REVISION" ? "REVISION" : "NOUVEAU",
    verses: String(body.verses || "").slice(0, 40),
    mention: String(body.mention || "Bien").slice(0, 30),
    recordedBy: access.user.fullName,
  });
  return Response.json({ ok: true });
}

export async function DELETE(request: Request) {
  const auth = await requireApiAuth(["ADMIN"]);
  if (!auth.ok) return auth.response;
  const id = Number(new URL(request.url).searchParams.get("id"));
  if (!Number.isInteger(id) || id <= 0) return Response.json({ error: "Ligne invalide." }, { status: 400 });
  await db.delete(quranProgress).where(eq(quranProgress.id, id));
  await logAudit({ user: auth.user, action: "DELETE", module: "QURAN", entityId: id, details: "Suppression d'une ligne de suivi du Coran" });
  return Response.json({ ok: true });
}
