export const LOCALES = ["sr-Latn-ME", "en", "ru"] as const;

export type Locale = (typeof LOCALES)[number];

export type LocaleKey = "me" | "en" | "ru";

export const localeKey: Record<Locale, LocaleKey> = {
  "sr-Latn-ME": "me",
  en: "en",
  ru: "ru",
};

type Localized<F extends string> = { [K in `${F}_${LocaleKey}`]: string };

/** Picks `name_me` / `name_en` / `name_ru` for the locale. */
export function tr<F extends string>(
  row: Localized<F>,
  field: F,
  locale: Locale,
): string {
  return row[`${field}_${localeKey[locale]}` as keyof Localized<F>];
}
