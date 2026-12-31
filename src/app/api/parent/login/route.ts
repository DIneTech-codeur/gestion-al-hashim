import { cookies, headers } from "next/headers";
import { and, desc, eq, gt } from "drizzle-orm";
import { db } from "@/db";
import { loginLogs, parentAccounts } from "@/db/schema";
import { getClientMetadata } from "@/lib/auth";
import { cleanPhone, PARENT_COOKIE, parentToken } from "@/lib/parent";
import { hashPin } from "@/lib/pin";

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const phone = cleanPhone(String(body.phone || "").slice(0, 30));
    const pin = String(body.pin || "");
    if (phone.length < 8 || !/^\d{6}$/.test(pin)) return Response.json({ error: "Numéro ou PIN incomplet." }, { status: 400 });
    const { ipAddress, userAgent } = await getClientMetadata();
    const key = `PARENT:${phone}`;
    const since = gt(loginLogs.createdAt, new Date(Date.now() - 15 * 60_000));

    // 5 erreurs de suite sur un numéro, ou 20 échecs parents depuis la même connexion.
    const mine = await db.select({ success: loginLogs.success }).from(loginLogs)
      .where(and(since, eq(loginLogs.usernameAttempt, key))).orderBy(desc(loginLogs.id)).limit(5);
    const fromIp = await db.select({ id: loginLogs.id }).from(loginLogs)
      .where(and(since, eq(loginLogs.ipAddress, ipAddress), eq(loginLogs.reason, "PIN parent refusé"))).limit(20);
    if ((mine.length === 5 && mine.every((r) => !r.success)) || fromIp.length === 20) {
      return Response.json({ error: "Trop d'essais. Réessayez dans 15 minutes." }, { status: 429 });
    }

    const [account] = await db.select().from(parentAccounts).where(eq(parentAccounts.phone, phone)).limit(1);
    const ok = account?.pinHash === hashPin(pin);
    await db.insert(loginLogs).values({
      userId: null, usernameAttempt: key, role: "PARENT", success: ok,
      reason: ok ? "Connexion parent" : "PIN parent refusé", ipAddress, userAgent,
    });
    if (!ok) return Response.json({ error: "Numéro ou PIN incorrect." }, { status: 401 });

    const { token, expires } = parentToken(account.id, account.pinHash);
    const https = new URL(request.url).protocol === "https:" || (await headers()).get("x-forwarded-proto") === "https";
    (await cookies()).set(PARENT_COOKIE, token, { secure: https, httpOnly: true, sameSite: "lax", path: "/", expires });
    return Response.json({ ok: true });
  } catch (error) {
    console.error("Erreur connexion parent:", error);
    return Response.json({ error: "Connexion impossible pour le moment." }, { status: 500 });
  }
}

export async function DELETE() {
  (await cookies()).delete(PARENT_COOKIE);
  return Response.json({ ok: true });
}
