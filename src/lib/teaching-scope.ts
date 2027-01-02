import { db } from "@/db";
import { classGroups, formations, learners, staff } from "@/db/schema";
import { eq, inArray, or } from "drizzle-orm";
import type { UserRole } from "./permissions";

type Person = {role: UserRole; staffId: number | null};

type Position = {formationId: number; classGroupId: number | null};
export const deniedClass = () => Response.json({error: "Cette classe ne vous est pas attribuée."}, {status:403});

export function teachingScope(user: Person, courses: {id: number; leadTeacherId: number | null}[], groups: {id: number; formationId: number; teacherId: number | null; quranTeacherId: number | null}[], extra: number[] = []) {
  const unrestricted = user.role !== "ENSEIGNANT";
  const staffId = user.staffId;
  const assigned = groups.filter(g => unrestricted || (staffId !== null && (staffId === g.teacherId || staffId === g.quranTeacherId || extra.includes(g.id))));
  const ownCourses = new Set(courses.filter(f => unrestricted || (staffId !== null && f.leadTeacherId === staffId)).map(f => f.id));
  const classIds = new Set(assigned.map(g => g.id));
  const courseIds = new Set([...ownCourses, ...assigned.map(g => g.formationId)]);
  const includes = (p: Position) => unrestricted || (p.classGroupId !== null ? classIds.has(p.classGroupId) : ownCourses.has(p.formationId));
  return { classIds, courseIds, includes };
}

// Authorize against database assignments, not the group given by the browser.
export async function teacherScope(user: Person) {
  if (!user.staffId) return teachingScope(user, [], []);
  const courses = await db.select({id: formations.id, leadTeacherId: formations.leadTeacherId}).from(formations).where(eq(formations.leadTeacherId,user.staffId));
  const groups = await db.select({id:classGroups.id, formationId:classGroups.formationId, teacherId:classGroups.teacherId, quranTeacherId:classGroups.quranTeacherId})
    .from(classGroups).where(or(eq(classGroups.teacherId,user.staffId), eq(classGroups.quranTeacherId,user.staffId)));
  const extra = await extraClassIds(user.staffId);
  const more = extra.length
    ? await db.select({id:classGroups.id, formationId:classGroups.formationId, teacherId:classGroups.teacherId, quranTeacherId:classGroups.quranTeacherId}).from(classGroups).where(inArray(classGroups.id, extra))
    : [];
  return teachingScope(user, courses, [...groups, ...more], extra);
}

export async function extraClassIds(staffId: number) {
  const [row] = await db.select({classIds: staff.classIds}).from(staff).where(eq(staff.id, staffId));
  return (row?.classIds || "").split(",").filter(Boolean).map(Number);
}

export async function mayTrack(user: Person, list: (Position & {learnerId: number})[]) {
  if (user.role !== "ENSEIGNANT") return true;
  if (!user.staffId || !list.length || list.some(r => !Number.isInteger(Number(r.learnerId)))) return false;
  const scope = await teacherScope(user);
  const people = await db.select({id: learners.id, formationId: learners.formationId, classGroupId: learners.classGroupId})
    .from(learners).where(inArray(learners.id,list.map(r => Number(r.learnerId))));
  const ids = new Map(people.map(p => [p.id, p]));
  return list.every(row => {
    const person = ids.get(Number(row.learnerId));
    return !!person && scope.includes(person) && person.formationId === Number(row.formationId)
      && (person.classGroupId ?? 0) === Number(row.classGroupId ?? 0);
  });
}
