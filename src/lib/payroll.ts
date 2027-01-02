// Paie : mois de 30 jours, 07h-12h30 et 15h-18h (8 h 30), tolérance 10 min, vendredi au repos.
const DAY_MIN = 510;
const SESSIONS = [[420, 750], [900, 1080]] as const;

export interface DayRecord {
  date: string; status: string; arrivalTime: string | null;
  punches?: string | null; activitySummary: string | null;
}

export const beninNow = () => {
  const iso = new Date(Date.now() + 3600_000).toISOString(); // Bénin = UTC+1
  return { date: iso.slice(0, 10), time: iso.slice(11, 16) };
};

const toMin = (t: string) => (t ? Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5)) : null);
const isScan = (r: DayRecord) => Boolean(r.arrivalTime?.includes(","));

/** times : "arrivée matin,sortie matin,arrivée soir,sortie soir" */
export function scanResult(times: string) {
  const p = times.split(",").map(toMin);
  let late = 0, extra = 0, absent = 0, forgot = false;
  SESSIONS.forEach(([start, end], i) => {
    const a = p[i * 2] ?? null, b = p[i * 2 + 1] ?? null;
    if (a === null && b === null) { absent += end - start; return; }
    if (a === null || b === null) forgot = true;
    if (a !== null && a - start > 10) late += Math.min(a, end) - start;
    if (b !== null) { late += Math.max(0, end - b); extra += Math.max(0, b - end); }
  });
  return { late: Math.max(0, late - extra), absent, forgot };
}

/** Premier jour scanné : les absences automatiques commencent à partir de là. */
export const firstScan = (records: DayRecord[]) => records.filter(isScan).map((r) => r.date).sort()[0];

export function monthPay(salary: number, records: DayRecord[], month: string, start?: string) {
  const today = beninNow().date;
  const lines: { date: string; label: string; amount: number }[] = [];
  let total = 0;
  const [y, m] = month.split("-").map(Number);
  for (let d = 1; d <= new Date(y, m, 0).getDate(); d++) {
    const date = `${month}-${String(d).padStart(2, "0")}`;
    const r = records.find((x) => x.date === date);
    let minutes = 0, label = "";
    if (!r) {
      if (!start || date < start || date >= today || new Date(`${date}T12:00:00Z`).getUTCDay() === 5) continue;
      minutes = DAY_MIN; label = "Absence (aucun scan)";
    } else if (r.status === "VACANCES") {
      minutes = DAY_MIN; label = "Vacances (non payé)";
    } else if (r.status === "ABSENT") {
      const motif = r.activitySummary?.trim();
      minutes = motif ? 0 : DAY_MIN;
      label = motif ? `Absence justifiée : ${motif}` : "Absence sans motif";
    } else if (r.status === "RETARD" || (r.status === "PRESENT" && isScan(r))) {
      const late = r.status === "RETARD" ? Math.max(0, Number(r.punches) || 0) : 0;
      const scan = isScan(r) ? scanResult(r.arrivalTime!) : null;
      const absent = scan && date < today ? scan.absent : 0;
      const parts = [late && `Retard de ${late} min`, absent && `Demi-journée manquée (${absent} min)`, scan?.forgot && date < today && "Oubli de scan à corriger"];
      minutes = Math.min(DAY_MIN, late + absent);
      label = parts.filter(Boolean).join(" - ") || (r.status === "RETARD" ? "Retard (minutes non saisies)" : "");
      if (!label) continue;
    } else continue;
    const exact = (salary / 30) * (minutes / DAY_MIN);
    total += exact;
    lines.push({ date, label, amount: Math.round(exact) });
  }
  const days = new Date(y, m, 0).getDate();
  const fullVacation = records.filter((x) => x.date.startsWith(month) && x.status === "VACANCES").length >= days;
  const deduction = fullVacation ? salary : Math.min(salary, Math.round(total));
  return { deduction, net: salary - deduction, lines };
}
