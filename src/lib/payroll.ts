// Règles de paie : 07h-12h30 et 15h-18h, mois de 30 jours, vendredi au repos.
export const SESSIONS = [[420, 750], [900, 1080]] as const;
const DAY_MIN = 510;
const TOLERANCE = 10;

const toMin = (t?: string) => (t ? Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5)) : null);

export interface DayRecord { date: string; status: string; punches?: string | null }

export function dayResult(rec: DayRecord | undefined) {
  if (!rec) return { missed: DAY_MIN, check: false };
  if (rec.status === "CONGE" || rec.status === "MISSION") return { missed: 0, check: false };
  if (rec.status === "ABSENT") return { missed: DAY_MIN, check: false };
  if (!rec.punches) return { missed: 0, check: true };
  const p = rec.punches.split(",").map(toMin);
  let missed = 0, extra = 0, check = false;
  SESSIONS.forEach(([start, end], i) => {
    const a = p[i * 2] ?? null, b = p[i * 2 + 1] ?? null;
    if (a === null && b === null) { missed += end - start; return; }
    if (a === null || b === null) check = true; // oubli : à corriger, sans retenue
    if (a !== null && a - start > TOLERANCE) missed += a - start;
    if (b !== null) { missed += Math.max(0, end - b); extra += Math.max(0, b - end); }
  });
  return { missed: Math.min(DAY_MIN, Math.max(0, missed - extra)), check };
}

export function monthPay(salary: number, records: DayRecord[], month: string, start: string, today: string) {
  let minutes = 0;
  const lines: { date: string; minutes: number; amount: number; check: boolean }[] = [];
  const [y, m] = month.split("-").map(Number);
  for (let d = 1; d <= new Date(y, m, 0).getDate(); d++) {
    const date = `${month}-${String(d).padStart(2, "0")}`;
    const rec = records.find((r) => r.date === date);
    if (date < start || date > today || (date === today && !rec)) continue;
    if (!rec && new Date(`${date}T12:00:00Z`).getUTCDay() === 5) continue;
    const r = dayResult(rec);
    minutes += r.missed;
    if (r.missed || r.check) lines.push({ date, minutes: r.missed, amount: Math.round((salary / 30) * (r.missed / DAY_MIN)), check: r.check });
  }
  const deduction = Math.min(salary, Math.round((salary / 30) * (minutes / DAY_MIN)));
  return { deduction, net: salary - deduction, lines };
}
