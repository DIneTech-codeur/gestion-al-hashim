import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { learners, learnerNotes } from "@/db/schema";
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
  const rows = await db.select().from(learnerNotes).where(eq(learnerNotes.learnerId, learnerId)).orderBy(desc(learnerNotes.date), desc(learnerNotes.id));
  return Response.json({ rows });
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  const learnerId = Number(body.learnerId);
  const access = await open(request, learnerId);
  if (!access.user) return access.response;
  const date = String(body.date || "");
  const content = String(body.content || "").trim().slice(0, 500);
  const category = String(body.category || "");
  if (!content || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !["MALADIE", "MANQUEMENT", "PROGRES", "REMARQUE"].includes(category)) {
    return Response.json({ error: "Date, type ou texte invalide." }, { status: 400 });
  }
  await db.insert(learnerNotes).values({
    learnerId, date, category, content,
    visibleToParent: body.visibleToParent === true,
    recordedBy: access.user.fullName,
  });
  return Response.json({ ok: true });
}

export async function DELETE(request: Request) {
  const auth = await requireApiAuth(["ADMIN"]);
  if (!auth.ok) return auth.response;
  const id = Number(new URL(request.url).searchParams.get("id"));
  if (!Number.isInteger(id) || id <= 0) return Response.json({ error: "Note invalide." }, { status: 400 });
  await db.delete(learnerNotes).where(eq(learnerNotes.id, id));
  await logAudit({ user: auth.user, action: "DELETE", module: "NOTES", entityId: id, details: "Suppression d'une note de suivi" });
  return Response.json({ ok: true });
}
