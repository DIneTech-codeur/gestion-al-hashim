import { db } from "@/db";
import { seals } from "@/db/schema";
import { logAudit, requireApiAuth } from "@/lib/auth";

export async function GET() {
  const auth = await requireApiAuth(["ADMIN"]);
  if (!auth.ok) return auth.response;
  const rows = await db.select().from(seals);
  return Response.json(Object.fromEntries(rows.map((r) => [r.key, r.data])));
}

export async function POST(request: Request) {
  const auth = await requireApiAuth(["ADMIN"]);
  if (!auth.ok) return auth.response;
  const body = await request.json().catch(() => ({}));
  const key = String(body.key || "");
  const data = String(body.data || "");
  if (!["directeur", "centre"].includes(key) || !/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(data) || data.length > 900_000) {
    return Response.json({ error: "Image invalide ou trop lourde." }, { status: 400 });
  }
  await db.insert(seals).values({ key, data }).onConflictDoUpdate({ target: seals.key, set: { data } });
  await logAudit({ user: auth.user, action: "CACHET", module: "PARAMETRES", entityId: key, details: "Image officielle mise à jour" });
  return Response.json({ ok: true });
}
