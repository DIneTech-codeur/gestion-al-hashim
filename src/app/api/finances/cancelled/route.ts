import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { cancelledReceipts, learners } from "@/db/schema";
import { requireApiAuth } from "@/lib/auth";

export async function GET() {
  const auth = await requireApiAuth(["ADMIN", "COMPTABLE"]);
  if (!auth.ok) return auth.response;
  const rows = await db
    .select({ r: cancelledReceipts, firstName: learners.firstName, lastName: learners.lastName })
    .from(cancelledReceipts)
    .leftJoin(learners, eq(learners.id, cancelledReceipts.learnerId))
    .orderBy(desc(cancelledReceipts.cancelledAt));
  return Response.json({ rows: rows.map(({ r, firstName, lastName }) => ({ ...r, name: `${lastName || ""} ${firstName || ""}`.trim() })) });
}
