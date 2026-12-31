import { cookies, headers } from "next/headers";
import { db } from "@/db";
import { loginLogs, users } from "@/db/schema";
import { and, desc, eq, gt, or } from "drizzle-orm";
import {
  createSession,
  getClientMetadata,
  logAudit,
  SESSION_COOKIE_NAME,
  verifyPassword,
} from "@/lib/auth";
import { ensureDatabaseInitialized } from "@/lib/seed";
import type { UserRole } from "@/lib/permissions";

export async function POST(request: Request) {
  try {
    await ensureDatabaseInitialized();
    const body = await request.json();
    const identifier = String(body.username || "").trim();
    const password = String(body.password || "");
    const { ipAddress, userAgent } = await getClientMetadata();

    if (!identifier || !password || identifier.length > 254 || password.length > 256) {
      return Response.json(
        { error: "Veuillez saisir votre identifiant et votre mot de passe." },
        { status: 400 }
      );
    }

    const [foundUser] = await db
      .select()
      .from(users)
      .where(or(eq(users.username, identifier), eq(users.email, identifier)))
      .limit(1);

    if (!foundUser) {
      await db.insert(loginLogs).values({
        userId: null,
        usernameAttempt: identifier,
        role: null,
        success: false,
        reason: "Identifiant inconnu",
        ipAddress,
        userAgent,
      });
      return Response.json(
        { error: "Identifiant ou mot de passe incorrect." },
        { status: 401 }
      );
    }

    // 5 échecs de suite en 15 minutes : le compte attend.
    const recent = await db
      .select({ success: loginLogs.success })
      .from(loginLogs)
      .where(and(eq(loginLogs.userId, foundUser.id), gt(loginLogs.createdAt, new Date(Date.now() - 15 * 60_000))))
      .orderBy(desc(loginLogs.id))
      .limit(5);
    if (recent.length === 5 && recent.every((r) => !r.success)) {
      return Response.json(
        { error: "Trop d'essais. Réessayez dans 15 minutes." },
        { status: 429 }
      );
    }

    if (!foundUser.isActive) {
      await db.insert(loginLogs).values({
        userId: foundUser.id,
        usernameAttempt: identifier,
        role: foundUser.role,
        success: false,
        reason: "Compte désactivé",
        ipAddress,
        userAgent,
      });
      return Response.json(
        {
          error:
            "Ce compte utilisateur a été suspendu par l'administration. Contactez la direction.",
        },
        { status: 403 }
      );
    }

    const valid = verifyPassword(password, foundUser.passwordHash);
    if (!valid) {
      await db.insert(loginLogs).values({
        userId: foundUser.id,
        usernameAttempt: identifier,
        role: foundUser.role,
        success: false,
        reason: "Mot de passe invalide",
        ipAddress,
        userAgent,
      });
      return Response.json(
        { error: "Identifiant ou mot de passe incorrect." },
        { status: 401 }
      );
    }

    const { signedToken, expiresAt } = await createSession(
      foundUser.id,
      ipAddress,
      userAgent
    );

    await db.insert(loginLogs).values({
      userId: foundUser.id,
      usernameAttempt: foundUser.username,
      role: foundUser.role,
      success: true,
      reason: "Connexion réussie",
      ipAddress,
      userAgent,
    });

    await logAudit({
      user: {
        id: foundUser.id,
        fullName: foundUser.fullName,
        role: foundUser.role as UserRole,
      },
      action: "CONNEXION",
      module: "SECURITE",
      entityId: foundUser.id,
      details: `Connexion réussie au système (${foundUser.role}) depuis ${ipAddress}`,
    });

    const cookieStore = await cookies();
    const https = new URL(request.url).protocol === "https:" || (await headers()).get("x-forwarded-proto") === "https";
    cookieStore.set(SESSION_COOKIE_NAME, signedToken, {
      secure: https,
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      expires: expiresAt,
    });

    return Response.json({
      user: {
        id: foundUser.id,
        username: foundUser.username,
        email: foundUser.email,
        fullName: foundUser.fullName,
        phone: foundUser.phone,
        role: foundUser.role,
        staffId: foundUser.staffId,
      },
    });
  } catch (error) {
    console.error("Erreur login:", error);
    return Response.json(
      { error: "Erreur interne lors de l'authentification." },
      { status: 500 }
    );
  }
}
