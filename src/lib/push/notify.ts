import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { inquiryPushCopy, messagePushCopy, replyPushCopy } from "./copy";
import { sendExpoPush, type ExpoPushMessage } from "./send";

async function claim(
  key: string,
  kind: "inquiry_new" | "inquiry_reply" | "message",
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
    console.error("claim push failed", error.message);
    return false;
  }
  return data === true;
}

async function dropTokens(tokens: string[]) {
  if (tokens.length === 0) return;
  const { error } = await createAdminClient()
    .from("device_push_tokens")
    .delete()
    .in("token", tokens);
  if (error) console.error("prune push tokens failed", error.message);
}

function toMessages(
  tokens: string[],
  note: { title: string; body: string },
  data: Record<string, string>,
): ExpoPushMessage[] {
  return tokens.map((to) => ({
    to,
    title: note.title,
    body: note.body,
    data,
    sound: "default",
    channelId: "default",
  }));
}

/** Biz app: a new inquiry matches this owner's business. */
export async function sendInquiryPush(inquiryId: string) {
  const { data, error } = await createAdminClient().rpc(
    "inquiry_push_recipients",
    { p_inquiry_id: inquiryId },
  );
  if (error) {
    console.error("inquiry push recipients failed", error.message);
    return;
  }
  for (const row of data ?? []) {
    if (!row.tokens?.length) continue;
    const key = `push:inquiry_new:${inquiryId}:${row.business_id}`;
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
    const note = inquiryPushCopy(row);
    const { pruned } = await sendExpoPush(
      toMessages(row.tokens, note, {
        kind: "inquiry",
        businessId: row.business_id,
        inquiryId,
      }),
    );
    await dropTokens(pruned);
  }
}

/** Consumer app: a business replied to this person's inquiry. */
export async function sendReplyPush(inquiryId: string, businessId: string) {
  const { data, error } = await createAdminClient().rpc("inquiry_reply_push", {
    p_inquiry_id: inquiryId,
    p_business_id: businessId,
  });
  if (error) {
    console.error("reply push failed", error.message);
    return;
  }
  const row = data?.[0];
  if (!row?.tokens?.length) return;
  const key = `push:inquiry_reply:${inquiryId}:${businessId}`;
  if (
    !(await claim(key, "inquiry_reply", row.seeker_id, inquiryId, businessId))
  )
    return;
  const { pruned } = await sendExpoPush(
    toMessages(row.tokens, replyPushCopy(row), {
      kind: "reply",
      inquiryId,
    }),
  );
  await dropTokens(pruned);
}

/** Whichever app opens the recipient's side of the thread. */
export async function sendMessagePush(messageId: string) {
  const { data, error } = await createAdminClient().rpc("message_push", {
    p_message_id: messageId,
  });
  if (error) {
    console.error("message push failed", error.message);
    return;
  }
  const row = data?.[0];
  if (!row?.tokens?.length) return;
  const key = `push:message:${messageId}`;
  if (!(await claim(key, "message", row.recipient_id, null, row.business_id)))
    return;
  const { pruned } = await sendExpoPush(
    toMessages(row.tokens, messagePushCopy(row), {
      kind: "message",
      conversationId: row.conversation_id,
    }),
  );
  await dropTokens(pruned);
}
