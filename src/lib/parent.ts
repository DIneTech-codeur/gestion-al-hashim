import { createHmac, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { parentAccounts } from "@/db/schema";

// Les parents ont leur propre cookie : il ne donne aucun accès à l'espace du personnel.
export const PARENT_COOKIE = "alhashim_parent";
const DAYS = 7;

// "+229 01 97 00 00 00", "0197000000" et "97000000" désignent le même numéro.
export function cleanPhone(value: string) {
  let n = value.replace(/\D/g, "").replace(/^00/, "");
  if (n.startsWith("229") && n.length >= 11) n = n.slice(3);
  if (n.length === 10 && n.startsWith("01")) n = n.slice(2);
  return n;
}

// La signature dépend du PIN : un nouveau PIN ferme les anciennes sessions.
function sign(payload: string, pinHash: string) {
  return createHmac("sha256", process.env.SESSION_SECRET || "").update(`parent:${payload}:${pinHash}`).digest("hex");
}

export function parentToken(id: number, pinHash: string) {
  const expires = Date.now() + DAYS * 86_400_000;
  return { token: `${id}.${expires}.${sign(`${id}.${expires}`, pinHash)}`, expires: new Date(expires) };
}

export async function currentParent() {
  const [id, expires, signature] = ((await cookies()).get(PARENT_COOKIE)?.value || "").split(".");
  if (!signature || !(Number(expires) > Date.now()) || !Number.isInteger(Number(id))) return null;
  const [account] = await db.select().from(parentAccounts).where(eq(parentAccounts.id, Number(id))).limit(1);
  if (!account) return null;
  const a = Buffer.from(signature);
  const b = Buffer.from(sign(`${id}.${expires}`, account.pinHash));
  return a.length === b.length && timingSafeEqual(a, b) ? account : null;
}
