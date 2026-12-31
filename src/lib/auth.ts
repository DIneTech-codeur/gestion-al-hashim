import { cookies, headers } from "next/headers";
import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "crypto";
import { db } from "@/db";
import { auditLogs, sessions, users } from "@/db/schema";
import { eq, gt, and } from "drizzle-orm";
import type { UserRole } from "./permissions";
import { isLocalWorkshop } from "./deployment";

export const SESSION_COOKIE_NAME = "alhashim_session_token";
const SESSION_DURATION_MS = 1000 * 60 * 60 * 24 * 7; // 7 jours

function getSessionSecret(): string {
  const secret = process.env.SESSION_SECRET;
  if (secret && secret.length >= 32) return secret;
  if (!isLocalWorkshop()) throw new Error("Clé de session privée manquante ou trop courte.");
  // Only the development server may use an ephemeral process key.
  const runtime = globalThis as typeof globalThis & { __workshopKey?: string };
  return runtime.__workshopKey ??= randomBytes(32).toString("hex");
}

export function validAccountPassword(value: string) {
  return value.length >= 8 && value.length <= 256;
}

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(":");
  if (parts.length !== 2) return false;
  const [salt, originalHash] = parts;
  const hashBuffer = scryptSync(password, salt, 64);
  const originalBuffer = Buffer.from(originalHash, "hex");
  if (hashBuffer.length !== originalBuffer.length) return false;
  return timingSafeEqual(hashBuffer, originalBuffer);
}

function signSessionId(sessionId: string): string {
  const signature = createHmac("sha256", getSessionSecret())
    .update(sessionId)
    .digest("hex");
  return `${sessionId}.${signature}`;
}

function verifySignedToken(token: string): string | null {
  const parts = token.split(".");
  if (parts.length !== 2 || !parts.every(part => /^[a-f0-9]{64}$/.test(part))) return null;
  const [sessionId, signature] = parts;
  const expected = createHmac("sha256", getSessionSecret())
    .update(sessionId)
    .digest("hex");
  const sigBuf = Buffer.from(signature, "hex");
  const expBuf = Buffer.from(expected, "hex");
  if (sigBuf.length !== expBuf.length) return null;
  if (!timingSafeEqual(sigBuf, expBuf)) return null;
  return sessionId;
}

export interface AuthenticatedUser {
  id: number;
  username: string;
  email: string;
  fullName: string;
  phone: string | null;
  role: UserRole;
  staffId: number | null;
  isActive: boolean;
}

export async function createSession(
  userId: number,
  ipAddress?: string,
  userAgent?: string
): Promise<{ signedToken: string; expiresAt: Date }> {
  const sessionId = randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + SESSION_DURATION_MS);

  await db.insert(sessions).values({
    id: sessionId,
    userId,
    expiresAt,
    ipAddress: ipAddress || "127.0.0.1",
    userAgent: userAgent || "Navigateur Web",
  });

  await db
    .update(users)
    .set({ lastLoginAt: new Date() })
    .where(eq(users.id, userId));

  return {
    signedToken: signSessionId(sessionId),
    expiresAt,
  };
}

export async function destroyCurrentSession(): Promise<void> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (raw) {
    const sessionId = verifySignedToken(raw);
    if (sessionId) {
      await db.delete(sessions).where(eq(sessions.id, sessionId));
    }
  }
}

export async function getCurrentUser(): Promise<AuthenticatedUser | null> {
  try {
    const cookieStore = await cookies();
    const raw = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (!raw) return null;

    const sessionId = verifySignedToken(raw);
    if (!sessionId) return null;

    const now = new Date();
    const [sessionRecord] = await db
      .select()
      .from(sessions)
      .where(and(eq(sessions.id, sessionId), gt(sessions.expiresAt, now)))
      .limit(1);

    if (!sessionRecord) return null;

    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.id, sessionRecord.userId))
      .limit(1);

    if (!user || !user.isActive) return null;

    return {
      id: user.id,
      username: user.username,
      email: user.email,
      fullName: user.fullName,
      phone: user.phone,
      role: user.role as UserRole,
      staffId: user.staffId,
      isActive: user.isActive,
    };
  } catch {
    return null;
  }
}

export async function requireApiAuth(allowedRoles?: UserRole[]): Promise<
  | { ok: true; user: AuthenticatedUser }
  | { ok: false; response: Response }
> {
  const user = await getCurrentUser();
  if (!user) {
    return {
      ok: false,
      response: Response.json(
        { error: "Session expirée ou non authentifiée. Veuillez vous connecter." },
        { status: 401 }
      ),
    };
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return {
      ok: false,
      response: Response.json(
        {
          error: `Accès refusé. Votre profil (${user.role}) n'est pas autorisé à effectuer cette opération.`,
        },
        { status: 403 }
      ),
    };
  }

  return { ok: true, user };
}

export async function getClientMetadata(): Promise<{
  ipAddress: string;
  userAgent: string;
}> {
  try {
    const hdrs = await headers();
    const forwarded = hdrs.get("x-forwarded-for");
    const ipAddress = forwarded
      ? forwarded.split(",")[0].trim()
      : hdrs.get("x-real-ip") || "127.0.0.1";
    const userAgent = hdrs.get("user-agent") || "Inconnu";
    return { ipAddress, userAgent };
  } catch {
    return { ipAddress: "127.0.0.1", userAgent: "Inconnu" };
  }
}

export async function logAudit(params: {
  user: Pick<AuthenticatedUser, "id" | "fullName" | "role">;
  action: string;
  module: string;
  entityId?: string | number | null;
  details: string;
}): Promise<void> {
  try {
    await db.insert(auditLogs).values({
      userId: params.user.id,
      userName: params.user.fullName,
      userRole: params.user.role,
      action: params.action,
      module: params.module,
      entityId:
        params.entityId !== undefined && params.entityId !== null
          ? String(params.entityId)
          : null,
      details: params.details,
    });
  } catch (err) {
    console.error("Erreur lors de l'enregistrement du journal d'audit:", err);
  }
}
