import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { bulletinNotes, learners } from "@/db/schema";
import { annualAverage, rankOf, trimester, type Report } from "./subjects";

// Bulletins calculés, classés entre les élèves d'une même formation.
export async function reports(year: string, formationId: number, wanted: number[]) {
  const group = await db.select({ id: learners.id }).from(learners).where(and(eq(learners.formationId, formationId), eq(learners.isArchived, false)));
  const ids = [...new Set([...group.map((g) => g.id), ...wanted])];
  const rows = await db.select().from(bulletinNotes).where(and(inArray(bulletinNotes.learnerId, ids), eq(bulletinNotes.year, year)));
  const notes = (id: number) => rows.filter((r) => r.learnerId === id);
  const ranked = group.map((g) => notes(g.id));
  const averages = [1, 2, 3].map((p) => ranked.map((n) => trimester(n, p).average));
  const annual = ranked.map(annualAverage);

  return new Map<number, Report>(wanted.map((id) => {
    const mine = notes(id);
    const inGroup = group.some((g) => g.id === id);
    const periods = Object.fromEntries([1, 2, 3].map((p) => {
      const t = trimester(mine, p);
      return [p, { ...t, rank: inGroup ? rankOf(averages[p - 1], t.average) : null }];
    }));
    const average = annualAverage(mine);
    return [id, { periods, annual: { average, rank: inGroup ? rankOf(annual, average) : null } }];
  }));
}
