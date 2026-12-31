import { eq } from "drizzle-orm";
import { db } from "@/db";
import { learners } from "@/db/schema";
import { requireApiAuth } from "@/lib/auth";
import { teacherScope } from "@/lib/teaching-scope";

export async function GET(request: Request) {
  const auth = await requireApiAuth(["ADMIN", "SECRETARIAT", "ENSEIGNANT"]);
  if (!auth.ok) return auth.response;
  const id = Number(new URL(request.url).searchParams.get("id"));
  if (!Number.isInteger(id) || id <= 0) return new Response(null, { status: 404 });
  const [l] = await db.select().from(learners).where(eq(learners.id, id)).limit(1);
  if (l && auth.user.role === "ENSEIGNANT" && !(await teacherScope(auth.user)).includes(l)) {
    return new Response(null, { status: 403 });
  }
  const m = l?.photoDataUrl?.match(/^data:(image\/(?:jpeg|png|webp));base64,(.+)$/);
  if (!m) return new Response(null, { status: 404 });
  return new Response(Buffer.from(m[2], "base64"), {
    headers: { "Content-Type": m[1], "Cache-Control": "private, max-age=3600" },
  });
}
