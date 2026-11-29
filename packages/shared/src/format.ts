import type { Locale } from "./locale";

export function formatEur(value: number, locale: Locale) {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: "EUR",
    maximumFractionDigits: Number.isInteger(value) ? 0 : 2,
  }).format(value);
}

/** 10+ / 20+ / 50+ / 100+, so a profile doesn't publish an exact view count. */
export function viewsBucket(views: number) {
  const buckets = [10000, 5000, 2000, 1000, 500, 200, 100, 50, 20, 10];
  return buckets.find((b) => views >= b) ?? null;
}

export type Hours = { weekday: number; opensAt: string; closesAt: string };

/** Current weekday (1–7) and "HH:MM" in Montenegro. */
export function nowInMontenegro(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Podgorica",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(date);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  const weekday =
    ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].indexOf(get("weekday")) +
    1;
  return { weekday, time: `${get("hour")}:${get("minute")}` };
}

export function isOpenNow(
  hours: Hours[],
  emergency24h = false,
  date = new Date(),
) {
  if (emergency24h) return true;
  const { weekday, time } = nowInMontenegro(date);
  return hours.some((h) => {
    const opens = h.opensAt.slice(0, 5);
    const closes = h.closesAt.slice(0, 5);
    if (closes > opens)
      return h.weekday === weekday && time >= opens && time < closes;
    const prevDay = weekday === 1 ? 7 : weekday - 1;
    return (
      (h.weekday === weekday && time >= opens) ||
      (h.weekday === prevDay && time < closes)
    );
  });
}

export function formatTime(value: string) {
  return value.slice(0, 5);
}
