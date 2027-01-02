// Paie : mois de 30 jours, journée de 8 h 30 (07h-12h30 et 15h-18h).
const DAY_MIN = 510;

export interface DayRecord { date: string; status: string; punches?: string | null; activitySummary: string | null }

export function monthPay(salary: number, records: DayRecord[], month: string) {
  const lines: { date: string; label: string; amount: number }[] = [];
  let total = 0;
  for (const r of records.filter((x) => x.date.startsWith(month)).sort((a, b) => a.date.localeCompare(b.date))) {
    let minutes = 0, label = "";
    if (r.status === "ABSENT") {
      const motif = r.activitySummary?.trim();
      minutes = motif ? 0 : DAY_MIN;
      label = motif ? `Absence justifiée : ${motif}` : "Absence sans motif";
    } else if (r.status === "RETARD") {
      minutes = Math.min(DAY_MIN, Math.max(0, Number(r.punches) || 0));
      label = minutes ? `Retard de ${minutes} min` : "Retard (minutes non saisies)";
    } else continue;
    const exact = (salary / 30) * (minutes / DAY_MIN);
    total += exact;
    lines.push({ date: r.date, label, amount: Math.round(exact) });
  }
  const deduction = Math.min(salary, Math.round(total));
  return { deduction, net: salary - deduction, lines };
}
