/**
 * Labels for the history days. The API sends plain dates ("2026-11-22") in its own
 * time zone; we build the Date from the parts so the browser's time zone can't
 * shift it to the previous or next day.
 */
export interface DayLabel {
  short: string; // first tick line: "Sat" / "Today"
  detail: string; // second tick line: "22" / "(live)"
  full: string; // tooltip and table: "Sat 22 Nov" / "Today (live)"
}

export function dayLabel(date: string, isToday: boolean): DayLabel {
  if (isToday) return { short: "Today", detail: "(live)", full: "Today (live)" };
  const [year, month, day] = date.split("-").map(Number);
  const value = new Date(year, month - 1, day);
  return {
    short: value.toLocaleDateString("en-GB", { weekday: "short" }),
    detail: String(day),
    full: value.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" }),
  };
}
