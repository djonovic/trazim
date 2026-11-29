import type { Locale } from "@/i18n/routing";

export {
  formatEur,
  formatTime,
  isOpenNow,
  nowInMontenegro,
  viewsBucket,
  type Hours,
} from "@trazim/shared";

/**
 * Montenegrin count phrase: "1 vodoinstalater", "21 vodoinstalater",
 * "3 vodoinstalatera", "12 vodoinstalatera". Returns null when the service
 * has no person noun (e.g. "Čišćenje"), so the caller falls back to "profila".
 */
export function countPhraseMe(
  count: number,
  nameMe: string,
  pluralGenMe: string | null,
) {
  if (!pluralGenMe) return null;
  const singular = count % 10 === 1 && count % 100 !== 11;
  return `${count} ${singular ? nameMe.toLowerCase() : pluralGenMe}`;
}

const MONTENEGRIN: Record<Locale, string> = {
  "sr-Latn-ME": "crnogorski",
  en: "Montenegrin",
  ru: "черногорский",
};

/** "engleski", "ruski"…; the site's own locale shows as Montenegrin, not "srpski (latinica, Crna Gora)". */
export function languageName(code: string, locale: Locale) {
  if (code === "sr-Latn-ME" || code === "cnr") return MONTENEGRIN[locale];
  return new Intl.DisplayNames([locale], { type: "language" }).of(code) ?? code;
}

/** ICU's sr-Latn uses ekavian "pre"; Montenegrin is "prije". */
export function ijekavian(text: string, locale: Locale) {
  return locale === "sr-Latn-ME" ? text.replace(/\bpre\b/g, "prije") : text;
}

const GENITIVE_MONTHS: Partial<Record<Locale, string[]>> = {
  "sr-Latn-ME": [
    "januara",
    "februara",
    "marta",
    "aprila",
    "maja",
    "juna",
    "jula",
    "avgusta",
    "septembra",
    "oktobra",
    "novembra",
    "decembra",
  ],
  ru: [
    "января",
    "февраля",
    "марта",
    "апреля",
    "мая",
    "июня",
    "июля",
    "августа",
    "сентября",
    "октября",
    "ноября",
    "декабря",
  ],
};

/** "od septembra 2026" / "с сентября 2026" (ICU only gives the nominative "septembar"). */
export function monthYearSince(date: Date, locale: Locale) {
  const months = GENITIVE_MONTHS[locale];
  if (months)
    return `${months[date.getMonth()]} ${date.getFullYear()}.`.replace(
      /\.$/,
      locale === "ru" ? " г." : ".",
    );
  return new Intl.DateTimeFormat(locale, {
    month: "long",
    year: "numeric",
  }).format(date);
}
