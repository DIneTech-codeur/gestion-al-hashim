import { cookies, headers } from "next/headers";
import { and, desc, eq, gt } from "drizzle-orm";
import { db } from "@/db";
import { loginLogs, users } from "@/db/schema";
import { createSession, getClientMetadata, SESSION_COOKIE_NAME } from "@/lib/auth";
import { hashPin } from "@/lib/pin";

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const pin = String(body.pin || "");
    if (!/^\d{6}$/.test(pin)) return Response.json({ error: "Le PIN contient 6 chiffres." }, { status: 400 });
    const { ipAddress, userAgent } = await getClientMetadata();

    const since = gt(loginLogs.createdAt, new Date(Date.now() - 15 * 60_000));
    const attempt = eq(loginLogs.usernameAttempt, "PIN");
    // 5 erreurs de suite depuis la même connexion, ou 30 au total : on attend.
    const mine = await db.select({ success: loginLogs.success }).from(loginLogs)
      .where(and(attempt, since, eq(loginLogs.ipAddress, ipAddress))).orderBy(desc(loginLogs.id)).limit(5);
    const failures = await db.select({ id: loginLogs.id }).from(loginLogs)
      .where(and(attempt, since, eq(loginLogs.success, false))).limit(30);
    if ((mine.length === 5 && mine.every((r) => !r.success)) || failures.length === 30) {
      return Response.json({ error: "Trop d'essais. Réessayez dans 15 minutes." }, { status: 429 });
    }

    const [user] = await db.select().from(users).where(eq(users.pinHash, hashPin(pin))).limit(1);
    const ok = Boolean(user?.isActive && user.role !== "ADMIN");
    await db.insert(loginLogs).values({
      userId: ok ? user.id : null, usernameAttempt: "PIN", role: ok ? user.role : null,
      success: ok, reason: ok ? "Connexion par PIN" : "PIN refusé", ipAddress, userAgent,
    });
    if (!ok) return Response.json({ error: "PIN incorrect." }, { status: 401 });

    const { signedToken, expiresAt } = await createSession(user.id, ipAddress, userAgent);
    const https = new URL(request.url).protocol === "https:" || (await headers()).get("x-forwarded-proto") === "https";
    (await cookies()).set(SESSION_COOKIE_NAME, signedToken, { secure: https, httpOnly: true, sameSite: "lax", path: "/", expires: expiresAt });
    return Response.json({ ok: true });
  } catch (error) {
    console.error("Erreur PIN:", error);
    return Response.json({ error: "Connexion impossible pour le moment." }, { status: 500 });
  }
}
