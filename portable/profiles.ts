import { db } from "@/db";
import { users, auditLogs, loginLogs } from "@/db/schema";
import { and, eq } from "drizzle-orm";
import type { UserRole } from "@/lib/permissions";
import { ensureDatabaseInitialized } from "./fixtures";
import { withTrial } from "./store";

// A role selector, not authentication: these identities only exist on this
// device. There are no login requests, passwords, or server session cookies.
let selectedId: number | null = null;
export const validAccountPassword = (value: string) => value === "";
export const hashPassword = () => "";

export function listProfiles() {
  return withTrial(async () => {
    await ensureDatabaseInitialized();
    const rows = await db.select({id: users.id, fullName: users.fullName, role: users.role, original: users.isDemo}).from(users).where(eq(users.isActive,true)).orderBy(users.id);
    return rows.map(u => ({...u, role: u.role as UserRole}));
  }, false);
}

async function findProfile(id: number) {
  const [row] = await db.select({ id: users.id, username: users.username, fullName: users.fullName,
    role: users.role, staffId: users.staffId, email: users.email, phone: users.phone })
    .from(users).where(and(eq(users.id, id), eq(users.isActive, true))).limit(1);
  return row ? { ...row, role: row.role as UserRole } : null;
}

type Profile = NonNullable<Awaited<ReturnType<typeof findProfile>>>;
export async function logAudit(params: { user: Profile; action: string; module: string; entityId?: string | number; details: string }) {
  const { user, action, module, entityId, details } = params;
  await db.insert(auditLogs).values({ userId: user.id, userName: user.fullName, userRole: user.role,
    action, module, entityId: entityId == null ? null : String(entityId), details });
}

export async function chooseProfile(id: number) {
  await withTrial(async () => {
    const user = await findProfile(id);
    if (!user) throw new Error("Ce profil a été suspendu.");
    await db.update(users).set({lastLoginAt: new Date()}).where(eq(users.id, user.id));
    await db.insert(loginLogs).values({ userId: user.id, usernameAttempt: user.username, role: user.role, success: true, reason: "Sélection d’un profil d’essai local" });
    await logAudit({ user, action: "ESSAI", module: "PROFILS", details: `Profil sélectionné : ${user.fullName}` });
  }, true);
  selectedId = id;
}

export async function closeProfile() {
  selectedId = null;
  return Response.json({ok: true});
}

export async function requireApiAuth(roles?: UserRole[]) {
  const user = selectedId == null ? null : await findProfile(selectedId);
  if (!user || (roles && !roles.includes(user.role))) {
    return {ok: false, response: Response.json({error: "Profil non autorisé pour cette action."}, {status: user ? 403 : 401})};
  }
  return {ok: true, user};
}
