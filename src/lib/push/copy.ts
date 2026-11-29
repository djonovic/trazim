import en from "../../../messages/en.json";
import ru from "../../../messages/ru.json";
import me from "../../../messages/sr-Latn-ME.json";
import type { Locale } from "@/i18n/routing";
import { asLocale, placePhrase, serviceName } from "@/lib/email/render";

const copy: Record<Locale, typeof me.Push> = {
  "sr-Latn-ME": me.Push,
  en: en.Push,
  ru: ru.Push,
};

function fill(template: string, vars: Record<string, string>) {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => vars[key] ?? "");
}

function excerpt(body: string) {
  const clean = body.replace(/\s+/g, " ").trim();
  if (clean.length <= 140) return clean;
  return `${clean.slice(0, 137)}…`;
}

export function inquiryPushCopy(input: {
  locale: string;
  business_name: string;
  service_name_me: string;
  service_name_en: string;
  service_name_ru: string;
  city_name_en: string;
  city_name_ru: string;
  city_locative_me: string;
  urgent: boolean;
}) {
  const locale = asLocale(input.locale);
  const t = copy[locale].inquiryNew;
  const body = fill(t.body, {
    business: input.business_name,
    place: placePhrase(locale, input),
  });
  return {
    title: fill(t.title, { service: serviceName(locale, input) }),
    body: input.urgent ? `${body} ${t.urgent}` : body,
  };
}

export function replyPushCopy(input: {
  locale: string;
  business_name: string;
  reply_body: string;
}) {
  const locale = asLocale(input.locale);
  const t = copy[locale].inquiryReply;
  return {
    title: fill(t.title, { business: input.business_name }),
    body: fill(t.body, { excerpt: excerpt(input.reply_body) }),
  };
}

export function messagePushCopy(input: {
  locale: string;
  for_business: boolean;
  business_name: string;
  sender_name: string;
  body: string;
}) {
  const locale = asLocale(input.locale);
  const block = input.for_business
    ? copy[locale].messageToBusiness
    : copy[locale].messageToUser;
  const sender = input.sender_name.trim() || copy[locale].someone;
  return {
    title: fill(block.title, { business: input.business_name, sender }),
    body: fill(block.body, {
      sender,
      excerpt: excerpt(input.body),
    }),
  };
}
