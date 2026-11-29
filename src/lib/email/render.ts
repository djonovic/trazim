import me from "../../../messages/sr-Latn-ME.json";
import en from "../../../messages/en.json";
import ru from "../../../messages/ru.json";
import type { Locale } from "@/i18n/routing";

const copy: Record<Locale, typeof me.Email> = {
  "sr-Latn-ME": me.Email,
  en: en.Email,
  ru: ru.Email,
};

export type MailKind = "inquiry_new" | "inquiry_reply" | "message";

export type InquiryMailInput = {
  locale: Locale;
  businessName: string;
  service: string;
  place: string;
  direct: boolean;
  urgent: boolean;
  panelUrl: string;
  unsubscribeUrl: string;
};

export type ReplyMailInput = {
  locale: Locale;
  businessName: string;
  service: string;
  place: string;
  reply: string;
  accountUrl: string;
  unsubscribeUrl: string;
};

export type MessageMailInput = {
  locale: Locale;
  forBusiness: boolean;
  businessName: string;
  senderName: string;
  body: string;
  threadUrl: string;
  unsubscribeUrl: string;
};

export type RenderedMail = {
  subject: string;
  html: string;
  text: string;
};

const lang: Record<Locale, string> = {
  "sr-Latn-ME": "sr",
  en: "en",
  ru: "ru",
};

export function asLocale(value: string | null | undefined): Locale {
  if (value === "en" || value === "ru" || value === "sr-Latn-ME") return value;
  return "sr-Latn-ME";
}

export function placePhrase(
  locale: Locale,
  names: {
    city_name_en: string;
    city_name_ru: string;
    city_locative_me: string;
  },
) {
  if (locale === "en") return `in ${names.city_name_en}`;
  if (locale === "ru") return `в городе ${names.city_name_ru}`;
  return names.city_locative_me;
}

export function serviceName(
  locale: Locale,
  names: {
    service_name_me: string;
    service_name_en: string;
    service_name_ru: string;
  },
) {
  if (locale === "en") return names.service_name_en;
  if (locale === "ru") return names.service_name_ru;
  return names.service_name_me;
}

function fill(template: string, vars: Record<string, string>) {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => vars[key] ?? "");
}

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function fillHtml(template: string, vars: Record<string, string>) {
  const safe: Record<string, string> = {};
  for (const [key, value] of Object.entries(vars))
    safe[key] = escapeHtml(value);
  return fill(template, safe);
}

function excerpt(body: string) {
  const clean = body.replace(/\s+/g, " ").trim();
  if (clean.length <= 280) return clean;
  return `${clean.slice(0, 277)}…`;
}

function layout(options: {
  locale: Locale;
  subject: string;
  preheader: string;
  heading: string;
  paragraphs: string[];
  quote?: { label: string; body: string };
  button: string;
  buttonUrl: string;
  unsubscribeLabel: string;
  unsubscribeUrl: string;
}) {
  const t = copy[options.locale];
  const paragraphs = options.paragraphs
    .map(
      (p) =>
        `<p style="margin:0 0 14px;font-size:16px;line-height:1.55;color:#1c2434;">${p}</p>`,
    )
    .join("");
  const quote = options.quote
    ? `<p style="margin:0 0 6px;font-size:12px;font-weight:700;letter-spacing:0.04em;text-transform:uppercase;color:#5c6b82;">${escapeHtml(options.quote.label)}</p>
       <p style="margin:0 0 18px;padding:12px 14px;background:#f4f6fb;border-radius:12px;font-size:15px;line-height:1.5;color:#1c2434;">${escapeHtml(options.quote.body)}</p>`
    : "";
  const html = `<!doctype html>
<html lang="${lang[options.locale]}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${escapeHtml(options.subject)}</title>
</head>
<body style="margin:0;padding:0;background:#f4f6fb;color:#1c2434;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(options.preheader)}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f6fb;">
    <tr>
      <td align="center" style="padding:32px 16px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border:1px solid #e6eaf2;border-radius:18px;">
          <tr>
            <td style="padding:28px 32px 4px;font-family:Manrope,Segoe UI,Helvetica,Arial,sans-serif;">
              <p style="margin:0;font-size:20px;font-weight:800;letter-spacing:-0.03em;color:#24346e;">${escapeHtml(t.brand)}</p>
              <p style="margin:2px 0 0;font-size:13px;color:#5c6b82;">trazim.me · ${escapeHtml(t.tagline)}</p>
            </td>
          </tr>
          <tr>
            <td style="padding:16px 32px 28px;font-family:Manrope,Segoe UI,Helvetica,Arial,sans-serif;">
              <h1 style="margin:0 0 14px;font-size:24px;line-height:1.25;letter-spacing:-0.03em;color:#1c2434;">${escapeHtml(options.heading)}</h1>
              ${paragraphs}
              ${quote}
              <a href="${escapeHtml(options.buttonUrl)}" style="display:inline-block;background:#24346e;color:#ffffff;text-decoration:none;font-weight:700;font-size:15px;border-radius:999px;padding:12px 22px;">${escapeHtml(options.button)}</a>
            </td>
          </tr>
        </table>
        <p style="max-width:560px;margin:16px 0 0;font-family:Manrope,Segoe UI,Helvetica,Arial,sans-serif;font-size:12px;line-height:1.5;color:#5c6b82;">
          ${escapeHtml(t.footer)}
          <a href="${escapeHtml(options.unsubscribeUrl)}" style="color:#24346e;">${escapeHtml(options.unsubscribeLabel)}</a>
        </p>
      </td>
    </tr>
  </table>
</body>
</html>`;
  return html;
}

export function renderInquiryMail(input: InquiryMailInput): RenderedMail {
  const t = copy[input.locale].inquiryNew;
  const vars = {
    business: input.businessName,
    service: input.service,
    place: input.place,
  };
  const subject = fill(t.subject, vars);
  const lines = [fill(t.body, vars)];
  if (input.direct) lines.push(fill(t.direct, vars));
  if (input.urgent) lines.push(t.urgent);
  const text = [
    subject,
    "",
    ...lines,
    "",
    `${t.button}: ${input.panelUrl}`,
    "",
    `${t.unsubscribe} ${input.unsubscribeUrl}`,
  ].join("\n");
  const paragraphs = [fillHtml(t.body, vars)];
  if (input.direct) paragraphs.push(fillHtml(t.direct, vars));
  if (input.urgent) paragraphs.push(escapeHtml(t.urgent));
  return {
    subject,
    text,
    html: layout({
      locale: input.locale,
      subject,
      preheader: fill(t.body, vars),
      heading: t.heading,
      paragraphs,
      button: t.button,
      buttonUrl: input.panelUrl,
      unsubscribeLabel: t.unsubscribe,
      unsubscribeUrl: input.unsubscribeUrl,
    }),
  };
}

export function renderReplyMail(input: ReplyMailInput): RenderedMail {
  const t = copy[input.locale].inquiryReply;
  const vars = {
    business: input.businessName,
    service: input.service,
    place: input.place,
  };
  const subject = fill(t.subject, vars);
  const body = fill(t.body, vars);
  const snippet = excerpt(input.reply);
  const text = [
    subject,
    "",
    body,
    "",
    `${t.excerpt}: ${snippet}`,
    "",
    `${t.button}: ${input.accountUrl}`,
    "",
    `${t.unsubscribe} ${input.unsubscribeUrl}`,
  ].join("\n");
  return {
    subject,
    text,
    html: layout({
      locale: input.locale,
      subject,
      preheader: body,
      heading: t.heading,
      paragraphs: [fillHtml(t.body, vars)],
      quote: { label: t.excerpt, body: snippet },
      button: t.button,
      buttonUrl: input.accountUrl,
      unsubscribeLabel: t.unsubscribe,
      unsubscribeUrl: input.unsubscribeUrl,
    }),
  };
}

export function renderMessageMail(input: MessageMailInput): RenderedMail {
  const block = copy[input.locale].message;
  const variant = input.forBusiness ? block.toBusiness : block.toUser;
  const sender = input.senderName.trim() || block.someone;
  const vars = { business: input.businessName, sender };
  const subject = fill(variant.subject, vars);
  const body = fill(variant.body, vars);
  const snippet = excerpt(input.body);
  const text = [
    subject,
    "",
    body,
    "",
    `${block.excerpt}: ${snippet}`,
    "",
    `${block.button}: ${input.threadUrl}`,
    "",
    `${block.unsubscribe} ${input.unsubscribeUrl}`,
  ].join("\n");
  return {
    subject,
    text,
    html: layout({
      locale: input.locale,
      subject,
      preheader: body,
      heading: variant.heading,
      paragraphs: [fillHtml(variant.body, vars)],
      quote: { label: block.excerpt, body: snippet },
      button: block.button,
      buttonUrl: input.threadUrl,
      unsubscribeLabel: block.unsubscribe,
      unsubscribeUrl: input.unsubscribeUrl,
    }),
  };
}
