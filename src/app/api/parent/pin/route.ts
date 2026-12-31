import { eq } from "drizzle-orm";
import { db } from "@/db";
import { learners, parentAccounts } from "@/db/schema";
import { logAudit, requireApiAuth } from "@/lib/auth";
import { cleanPhone } from "@/lib/parent";
import { hashPin, newPin } from "@/lib/pin";

export async function POST(request: Request) {
  const auth = await requireApiAuth(["ADMIN", "SECRETARIAT"]);
  if (!auth.ok) return auth.response;
  const body = await request.json().catch(() => ({}));
  const [l] = await db.select().from(learners).where(eq(learners.id, Number(body.learnerId) || 0)).limit(1);
  const phone = cleanPhone(l?.guardianPhone || "");
  if (!l || phone.length < 8) return Response.json({ error: "Numéro du parent manquant ou incomplet." }, { status: 400 });
  try {
    const pin = newPin();
    const pinHash = hashPin(pin);
    await db.insert(parentAccounts).values({ phone, pinHash }).onConflictDoUpdate({ target: parentAccounts.phone, set: { pinHash } });
    await logAudit({ user: auth.user, action: "PIN", module: "PARENTS", entityId: l.id, details: `PIN parent généré (${l.matricule})` });
    return Response.json({ pin });
  } catch (error) {
    console.error("Erreur PIN parent:", error);
    return Response.json({ error: "Impossible. Vérifiez que maj-parents.sql a été lancé." }, { status: 500 });
  }
}
