import "server-only";
import { after } from "next/server";
import { getPathname } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { absoluteUrl } from "@/lib/seo/metadata";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  sendInquiryPush,
  sendMessagePush,
  sendReplyPush,
} from "@/lib/push/notify";
import { deliverEmail, willSendMail } from "./deliver";
import {
  asLocale,
  placePhrase,
  renderInquiryMail,
  renderMessageMail,
  renderReplyMail,
  serviceName,
  type MailKind,
} from "./render";

function unsubscribeUrl(locale: Locale, token: string, kind: MailKind) {
  const path = getPathname({
    locale,
    href: {
      pathname: "/odjava-mejlova/[token]",
      params: { token },
    },
  });
  return absoluteUrl(`${path}?k=${kind}`);
}

function oneClickUrl(token: string, kind: MailKind) {
  return absoluteUrl(
    `/api/email/unsubscribe?token=${encodeURIComponent(token)}&kind=${kind}`,
  );
}

async function claim(
  key: string,
  kind: MailKind,
  recipientId: string,
  inquiryId: string | null,
  businessId: string,
) {
  const { data, error } = await createAdminClient().rpc("claim_email_send", {
    p_key: key,
    p_kind: kind,
    p_recipient_id: recipientId,
    p_inquiry_id: inquiryId,
    p_business_id: businessId,
  });
  if (error) {
    console.error("claim email failed", error.message);
    return false;
  }
  return data === true;
}

async function markSent(key: string) {
  const { error } = await createAdminClient().rpc("mark_email_sent", {
    p_key: key,
  });
  if (error) console.error("mark email failed", error.message);
}

async function sendNewInquiry(inquiryId: string) {
  if (!willSendMail()) return;
  const { data, error } = await createAdminClient().rpc(
    "inquiry_mail_recipients",
    { p_inquiry_id: inquiryId },
  );
  if (error) {
    console.error("inquiry recipients failed", error.message);
    return;
  }
  for (const row of data ?? []) {
    if (!row.owner_email) continue;
    const locale = asLocale(row.locale);
    const token = row.unsubscribe_token;
    const panelPath = getPathname({
      locale,
      href: { pathname: "/panel/[id]", params: { id: row.business_id } },
    });
    const mail = renderInquiryMail({
      locale,
      businessName: row.business_name,
      service: serviceName(locale, row),
      place: placePhrase(locale, row),
      direct: row.direct,
      urgent: row.urgent,
      panelUrl: absoluteUrl(`${panelPath}?tab=inquiries#upit-${inquiryId}`),
      unsubscribeUrl: unsubscribeUrl(locale, token, "inquiry_new"),
    });
    const key = `inquiry_new:${inquiryId}:${row.business_id}`;
    if (
      !(await claim(
        key,
        "inquiry_new",
        row.owner_id,
        inquiryId,
        row.business_id,
      ))
    )
      continue;
    const sent = await deliverEmail({
      to: row.owner_email,
      subject: mail.subject,
      html: mail.html,
      text: mail.text,
      unsubscribeUrl: oneClickUrl(token, "inquiry_new"),
    });
    if (sent) await markSent(key);
  }
}

async function sendInquiryReply(inquiryId: string, businessId: string) {
  if (!willSendMail()) return;
  const { data, error } = await createAdminClient().rpc("inquiry_reply_mail", {
    p_inquiry_id: inquiryId,
    p_business_id: businessId,
  });
  if (error) {
    console.error("inquiry reply mail failed", error.message);
    return;
  }
  const row = data?.[0];
  if (!row?.seeker_email) return;
  const locale = asLocale(row.locale);
  const token = row.unsubscribe_token;
  const mail = renderReplyMail({
    locale,
    businessName: row.business_name,
    service: serviceName(locale, row),
    place: placePhrase(locale, row),
    reply: row.reply_body,
    accountUrl: absoluteUrl(getPathname({ locale, href: "/moj-nalog" })),
    unsubscribeUrl: unsubscribeUrl(locale, token, "inquiry_reply"),
  });
  const key = `inquiry_reply:${inquiryId}:${businessId}`;
  if (
    !(await claim(key, "inquiry_reply", row.seeker_id, inquiryId, businessId))
  )
    return;
  const sent = await deliverEmail({
    to: row.seeker_email,
    subject: mail.subject,
    html: mail.html,
    text: mail.text,
    unsubscribeUrl: oneClickUrl(token, "inquiry_reply"),
  });
  if (sent) await markSent(key);
}

async function settle(label: string, task: () => Promise<void>) {
  try {
    await task();
  } catch (e) {
    console.error(label, e instanceof Error ? e.message : e);
  }
}

/** After the inquiry row is stored. Failures stay in the log. */
export function notifyNewInquiry(inquiryId: string) {
  after(async () => {
    await settle("inquiry email failed", () => sendNewInquiry(inquiryId));
    await settle("inquiry push failed", () => sendInquiryPush(inquiryId));
  });
}

async function sendNewMessage(messageId: string) {
  if (!willSendMail()) return;
  const { data, error } = await createAdminClient().rpc("message_mail", {
    p_message_id: messageId,
  });
  if (error) {
    console.error("message mail failed", error.message);
    return;
  }
  const row = data?.[0];
  if (!row?.recipient_email) return;
  const locale = asLocale(row.locale);
  const token = row.unsubscribe_token;
  const threadPath = getPathname({
    locale,
    href: { pathname: "/poruke/[id]", params: { id: row.conversation_id } },
  });
  const mail = renderMessageMail({
    locale,
    forBusiness: row.for_business,
    businessName: row.business_name,
    senderName: row.sender_name,
    body: row.body,
    threadUrl: absoluteUrl(threadPath),
    unsubscribeUrl: unsubscribeUrl(locale, token, "message"),
  });
  const key = `message:${messageId}`;
  if (!(await claim(key, "message", row.recipient_id, null, row.business_id)))
    return;
  const sent = await deliverEmail({
    to: row.recipient_email,
    subject: mail.subject,
    html: mail.html,
    text: mail.text,
    unsubscribeUrl: oneClickUrl(token, "message"),
  });
  if (sent) await markSent(key);
}

/** After the reply row is stored. Failures stay in the log. */
export function notifyInquiryReply(inquiryId: string, businessId: string) {
  after(async () => {
    await settle("reply email failed", () =>
      sendInquiryReply(inquiryId, businessId),
    );
    await settle("reply push failed", () =>
      sendReplyPush(inquiryId, businessId),
    );
  });
}

/** After the message row is stored. One mail per message, if they still want it. */
export function notifyNewMessage(messageId: string) {
  after(async () => {
    await settle("message email failed", () => sendNewMessage(messageId));
    await settle("message push failed", () => sendMessagePush(messageId));
  });
}
