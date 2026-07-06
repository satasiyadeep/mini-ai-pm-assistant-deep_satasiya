/**
 * Date helpers used to anchor the LLM's relative-date resolution
 * ("next Friday", "by EOD tomorrow", etc.) to a concrete calendar date,
 * and to format dates consistently in the UI.
 *
 * Design note: the LLM is given today's date + weekday + timezone as
 * explicit context (see lib/anthropic.ts) instead of being asked to guess.
 * Anchoring this way is what makes relative-date extraction reliable.
 */

const DEFAULT_TIMEZONE = process.env.APP_TIMEZONE || "Asia/Kolkata";

/** Returns today's date formatted as YYYY-MM-DD in the app's timezone. */
export function getTodayISO(timeZone: string = DEFAULT_TIMEZONE): string {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  return formatter.format(new Date()); // en-CA locale formats as YYYY-MM-DD
}

/** Returns the weekday name (e.g. "Monday") for today in the app's timezone. */
export function getTodayWeekday(timeZone: string = DEFAULT_TIMEZONE): string {
  return new Intl.DateTimeFormat("en-US", { timeZone, weekday: "long" }).format(
    new Date()
  );
}

/** Human-friendly date for the UI, e.g. "2026-07-09" -> "9 Jul 2026". */
export function formatDueDate(iso: string | null): string {
  if (!iso) return "—";

  const date = new Date(iso);

  if (isNaN(date.getTime())) {
    return "—";
  }

  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

export function getAppTimezone(): string {
  return DEFAULT_TIMEZONE;
}
  