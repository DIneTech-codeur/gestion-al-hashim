import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { bulletinNotes, formations, learners } from "@/db/schema";
import { annualAverage, rankOf, subjectsOf, trimester, type Report } from "./subjects";

// Bulletins calculés, classés entre les élèves d'une même formation.
export async function reports(year: string, formationId: number, wanted: number[]) {
  const group = await db.select().from(learners).where(and(eq(learners.formationId, formationId), eq(learners.isArchived, false)));
  const [course] = await db.select().from(formations).where(eq(formations.id, formationId));
  const people = await db.select().from(learners).where(inArray(learners.id, wanted));
  const chosen = (id: number) => subjectsOf([...group, ...people].find((l) => l.id === id)?.subjects || "", course?.subjects);
  const ids = [...new Set([...group.map((g) => g.id), ...wanted])];
  const rows = await db.select().from(bulletinNotes).where(and(inArray(bulletinNotes.learnerId, ids), eq(bulletinNotes.year, year)));
  const notes = (id: number) => rows.filter((r) => r.learnerId === id);
  const averages = [1, 2, 3].map((p) => group.map((g) => trimester(notes(g.id), p, chosen(g.id)).average));
  const annual = group.map((g) => annualAverage(notes(g.id), chosen(g.id)));

  return new Map<number, Report>(wanted.map((id) => {
    const mine = notes(id);
    const inGroup = group.some((g) => g.id === id);
    const periods = Object.fromEntries([1, 2, 3].map((p) => {
      const t = trimester(mine, p, chosen(id));
      return [p, { ...t, rank: inGroup ? rankOf(averages[p - 1], t.average) : null }];
    }));
    const average = annualAverage(mine, chosen(id));
    return [id, { periods, annual: { average, rank: inGroup ? rankOf(annual, average) : null } }];
  }));
}
