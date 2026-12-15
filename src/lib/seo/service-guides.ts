import type { Locale } from "@/i18n/routing";
import {
  FALLBACK,
  SERVICE_GUIDES,
  type GuideFaq,
  type GuidePrice,
} from "./guide-copy.ts";

export type {
  GuideFaq,
  GuideLocale,
  GuidePrice,
  ServiceGuide,
} from "./guide-copy.ts";
export { FALLBACK, SERVICE_GUIDES } from "./guide-copy.ts";

function fill(template: string, vars: Record<string, string>) {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => vars[key] ?? "");
}

/** Phrase that drops into "{where}": "u Podgorici", "in Podgorica", "в г. Подгорица". */
export function guideWhere(locale: Locale, locative: string | null) {
  if (!locative) {
    if (locale === "sr-Latn-ME") return "u Crnoj Gori";
    if (locale === "en") return "in Montenegro";
    return "в Черногории";
  }
  if (locale === "sr-Latn-ME") return locative;
  if (locale === "en") return `in ${locative}`;
  return `в г. ${locative}`;
}

/** "a, b i c" / "a, b and c" / "a, b и c". */
export function joinPhrase(items: string[], locale: Locale) {
  if (items.length <= 1) return items[0] ?? "";
  const conj = locale === "en" ? " and " : locale === "ru" ? " и " : " i ";
  return `${items.slice(0, -1).join(", ")}${conj}${items[items.length - 1]}`;
}

/**
 * Intro, approximate prices and FAQ for one service.
 * Hand-written guides win. Otherwise the database description and FAQ are
 * kept, with a one-line city lead, and a generic FAQ only when the database
 * has none.
 */
export function buildGuideCopy(opts: {
  locale: Locale;
  slug: string;
  serviceName: string;
  where: string;
  dbDescription: string | null;
  dbFaq: GuideFaq[];
}): {
  intro: string;
  prices: GuidePrice[] | null;
  faq: GuideFaq[];
} {
  const vars = { service: opts.serviceName, where: opts.where };
  const guide = SERVICE_GUIDES[opts.slug]?.[opts.locale];
  if (guide) {
    return {
      intro: fill(guide.intro, vars),
      prices: guide.prices.map((row) => ({ ...row })),
      faq: guide.faq.map((item) => ({ ...item })),
    };
  }
  const fb = FALLBACK[opts.locale];
  return {
    intro: opts.dbDescription
      ? `${fill(fb.lead, vars)} ${opts.dbDescription}`
      : fill(fb.intro, vars),
    prices: null,
    faq: opts.dbFaq.length
      ? opts.dbFaq
      : fb.faq.map((item) => ({
          q: fill(item.q, vars),
          a: fill(item.a, vars),
        })),
  };
}
