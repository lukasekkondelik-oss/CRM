/** Počet kalendářních dní (v pražském čase) od `from` do `now`: dnes = 0, včera = 1; nikdy záporné. */
export function calendarDaysSince(from: string | number | Date, now: number): number {
  const day = (t: number) => {
    const [y, m, d] = new Date(t).toLocaleDateString("sv-SE", { timeZone: "Europe/Prague" }).split("-").map(Number);
    return Date.UTC(y, m - 1, d) / 86_400_000;
  };
  return Math.max(0, Math.round(day(now) - day(new Date(from).getTime())));
}
