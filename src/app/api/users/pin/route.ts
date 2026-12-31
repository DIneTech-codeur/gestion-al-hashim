import { randomBytes } from "crypto";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { sessions, users } from "@/db/schema";
import { hashPassword, logAudit, requireApiAuth } from "@/lib/auth";
import { hashPin, newPin } from "@/lib/pin";

const ROLES = ["SECRETARIAT", "COMPTABLE", "ENSEIGNANT"];

// Crée un compte à PIN, ou donne un nouveau PIN à un compte existant.
export async function POST(request: Request) {
  const auth = await requireApiAuth(["ADMIN"]);
  if (!auth.ok) return auth.response;
  const body = await request.json().catch(() => ({}));
  const userId = Number(body.userId || 0);
  const fullName = String(body.fullName || "").trim().slice(0, 80);
  const role = String(body.role || "");
  const staffId = Number(body.staffId || 0) || null;

  if (userId) {
    const [u] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
    if (!u || u.role === "ADMIN") return Response.json({ error: "Pas de PIN pour ce compte." }, { status: 400 });
  } else if (!fullName || !ROLES.includes(role) || (role === "ENSEIGNANT" && !staffId)) {
    return Response.json({ error: "Nom, rôle ou fiche enseignant manquant." }, { status: 400 });
  }

  // Le PIN est unique : en cas de doublon, on en tire un autre.
  for (let i = 0; i < 5; i++) {
    const pin = newPin();
    try {
      if (userId) {
        await db.update(users).set({ pinHash: hashPin(pin) }).where(eq(users.id, userId));
        await db.delete(sessions).where(eq(sessions.userId, userId));
      } else {
        const username = `pin-${randomBytes(4).toString("hex")}`;
        await db.insert(users).values({
          username, email: `${username}@pin.local`, fullName, role, staffId,
          passwordHash: hashPassword(randomBytes(32).toString("hex")),
          pinHash: hashPin(pin), isActive: true, isDemo: false,
        });
      }
      await logAudit({ user: auth.user, action: "PIN", module: "UTILISATEURS", entityId: userId || fullName, details: userId ? "Nouveau PIN" : `Compte ${role} créé avec PIN` });
      return Response.json({ pin });
    } catch (error) {
      if (i === 4) console.error("Erreur PIN:", error);
    }
  }
  return Response.json({ error: "Création impossible. Vérifiez que maj-pin.sql a été lancé." }, { status: 500 });
}
