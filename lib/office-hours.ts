/**
 * Are the team in? Shared by the phone agent's check_office_hours tool and by
 * the quote endpoint, so the answer cannot differ between them.
 *
 * Europe/London, so the clock change is handled without us tracking it.
 */
// 09:00 to 17:00 per the client: the agent covers 17:00 to 09:00, and the team
// take over at nine.
const OPEN_HOUR = Number(process.env.OFFICE_OPEN_HOUR ?? 9);
const CLOSE_HOUR = Number(process.env.OFFICE_CLOSE_HOUR ?? 17);
const OPEN_DAYS = (process.env.OFFICE_OPEN_DAYS ?? "1,2,3,4,5,6")
  .split(",")
  .map((d) => Number(d.trim()))
  .filter((d) => Number.isFinite(d));

export function officeState(): { isOpen: boolean; clock: string } {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/London",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date());
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  const weekday = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(get("weekday"));
  const hour = Number(get("hour"));
  return {
    isOpen: OPEN_DAYS.includes(weekday) && hour >= OPEN_HOUR && hour < CLOSE_HOUR,
    clock: `${get("hour")}:${get("minute")}`,
  };
}

export const OFFICE_HOURS_CONFIG = { OPEN_HOUR, CLOSE_HOUR, OPEN_DAYS };

const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

function hourLabel(hour: number): string {
  if (hour === 0 || hour === 24) return "midnight";
  if (hour === 12) return "midday";
  return hour < 12 ? `${hour}am` : `${hour - 12}pm`;
}

/**
 * The opening hours in words, e.g. "Monday to Saturday, 9am to 5pm UK time". Built
 * from the same settings as officeState(); the agent guessed "Monday to Friday" when
 * a caller asked, because nothing told it.
 */
export function describeOfficeHours(): string {
  const days = Array.from(new Set(OPEN_DAYS))
    .filter((d) => d >= 0 && d <= 6)
    .sort((a, b) => a - b);
  const consecutive = days.every((d, i) => i === 0 || d === days[i - 1] + 1);
  const dayText =
    days.length === 0
      ? "no days"
      : days.length === 1
        ? DAY_NAMES[days[0]]
        : consecutive
          ? `${DAY_NAMES[days[0]]} to ${DAY_NAMES[days[days.length - 1]]}`
          : days.map((d) => DAY_NAMES[d]).join(", ");
  return `${dayText}, ${hourLabel(OPEN_HOUR)} to ${hourLabel(CLOSE_HOUR)} UK time`;
}
