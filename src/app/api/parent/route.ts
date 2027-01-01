import { and, desc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { bulletinMarks, centerSettings, formations, learnerAttendance, learnerNotes, learners, payments, quranProgress } from "@/db/schema";
import { cleanPhone, currentParent } from "@/lib/parent";
import { computeLearnerFinance } from "@/lib/types";

export async function GET() {
  const parent = await currentParent();
  if (!parent) return Response.json({ error: "Non connecté." }, { status: 401 });

  const everyone = await db.select().from(learners).where(eq(learners.isArchived, false));
  const children = everyone.filter((l) => cleanPhone(l.guardianPhone) === parent.phone);
  const ids = children.map((c) => c.id);
  const [settings] = await db.select().from(centerSettings).limit(1);
  if (!ids.length) return Response.json({ center: settings?.centerName, children: [] });

  const [courses, pays, att, notes, quran, marks] = await Promise.all([
    db.select().from(formations),
    db.select().from(payments).where(inArray(payments.learnerId, ids)).orderBy(desc(payments.paymentDate)),
    db.select().from(learnerAttendance).where(inArray(learnerAttendance.learnerId, ids)).orderBy(desc(learnerAttendance.date)),
    db.select().from(learnerNotes).where(and(inArray(learnerNotes.learnerId, ids), eq(learnerNotes.visibleToParent, true))).orderBy(desc(learnerNotes.date)),
    db.select().from(quranProgress).where(inArray(quranProgress.learnerId, ids)).orderBy(desc(quranProgress.date)),
    db.select().from(bulletinMarks).where(and(inArray(bulletinMarks.learnerId, ids), eq(bulletinMarks.year, settings.academicYear))),
  ]);

  // On n'envoie au parent que les champs utiles.
  return Response.json({
    center: settings?.centerName,
    children: children.map((c) => {
      const course = courses.find((f) => f.id === c.formationId);
      const mine = pays.filter((p) => p.learnerId === c.id);
      const money = computeLearnerFinance(c as never, mine as never, settings as never, course as never);
      return {
        id: c.id, name: `${c.firstName} ${c.lastName}`, matricule: c.matricule, formation: course?.name || "",
        paid: mine.reduce((s, p) => s + p.amount, 0), due: money.remainingDue,
        payments: mine.map((p) => ({ date: p.paymentDate, receipt: p.receiptNumber, amount: p.amount })),
        attendance: att.filter((a) => a.learnerId === c.id).map((a) => ({ date: a.date, status: a.status })),
        marks: marks.filter((m) => m.learnerId === c.id).map((m) => ({ period: m.period, subject: m.subject, mark: m.mark })).filter((m) => m.period <= 2),
        notes: notes.filter((n) => n.learnerId === c.id).map((n) => ({ date: n.date, category: n.category, content: n.content })),
        quran: quran.filter((q) => q.learnerId === c.id).slice(0, 20).map((q) => ({ date: q.date, surah: q.surah, verses: q.verses, mention: q.mention })),
      };
    }),
  });
}
