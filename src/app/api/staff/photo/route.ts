import { eq } from "drizzle-orm";
import { db } from "@/db";
import { staff } from "@/db/schema";
import { requireApiAuth } from "@/lib/auth";

const IMAGE = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/;

export async function GET(request: Request) {
  const auth = await requireApiAuth(["ADMIN", "SECRETARIAT"]);
  if (!auth.ok) return auth.response;
  const id = Number(new URL(request.url).searchParams.get("id"));
  if (!Number.isInteger(id) || id <= 0) return new Response(null, { status: 404 });
  const [s] = await db.select({ photo: staff.photoDataUrl }).from(staff).where(eq(staff.id, id)).limit(1);
  const m = s?.photo?.match(IMAGE);
  if (!m) return new Response(null, { status: 404 });
  return new Response(Buffer.from(m[1], "base64"), { headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, no-cache" } });
}

export async function POST(request: Request) {
  const auth = await requireApiAuth(["ADMIN"]);
  if (!auth.ok) return auth.response;
  const body = await request.json().catch(() => null);
  const id = Number(body?.id);
  const photo = String(body?.photo || "");
  if (!Number.isInteger(id) || id <= 0 || photo.length > 500_000 || !IMAGE.test(photo)) {
    return Response.json({ error: "Photo invalide." }, { status: 400 });
  }
  await db.update(staff).set({ photoDataUrl: photo }).where(eq(staff.id, id));
  return Response.json({ ok: true });
}
