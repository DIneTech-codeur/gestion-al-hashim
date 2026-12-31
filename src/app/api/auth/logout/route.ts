import { cookies } from "next/headers";
import {
  destroyCurrentSession,
  getCurrentUser,
  logAudit,
  SESSION_COOKIE_NAME,
} from "@/lib/auth";

export async function POST() {
  try {
    const user = await getCurrentUser();
    if (user) {
      await logAudit({
        user,
        action: "DECONNEXION",
        module: "SECURITE",
        entityId: user.id,
        details: `Déconnexion volontaire de ${user.fullName}`,
      });
    }
    await destroyCurrentSession();
    const cookieStore = await cookies();
    cookieStore.delete(SESSION_COOKIE_NAME);
    return Response.json({ ok: true });
  } catch {
    return Response.json({ ok: true });
  }
}
