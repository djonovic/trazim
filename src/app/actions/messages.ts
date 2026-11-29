"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { notifyNewMessage } from "@/lib/email/notify";
import { createClient } from "@/lib/supabase/server";

const bodySchema = z.string().trim().min(1).max(2000);

function fail(error: "limit" | "invalid" | "auth" | "own" | "generic") {
  return { ok: false as const, error };
}

function mapSendError(message: string) {
  if (message.includes("rate_limited")) return fail("limit");
  if (message.includes("invalid_body")) return fail("invalid");
  if (message.includes("not_authenticated")) return fail("auth");
  if (message.includes("not_allowed")) return fail("own");
  return fail("generic");
}

function refreshLists() {
  revalidatePath("/[locale]/moj-nalog", "page");
  revalidatePath("/[locale]/panel", "page");
  revalidatePath("/[locale]/poruke/[id]", "page");
}

/** The one thread between the signed-in person and this business. */
export async function openConversation(businessId: string) {
  if (!z.uuid().safeParse(businessId).success) return fail("generic");
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return fail("auth");
  const { data, error } = await supabase.rpc("open_conversation", {
    p_business_id: businessId,
  });
  if (error || !data) {
    console.error("open conversation failed", error?.message);
    return error ? mapSendError(error.message) : fail("generic");
  }
  return { ok: true as const, id: data };
}

export async function sendMessage(conversationId: string, body: string) {
  if (!z.uuid().safeParse(conversationId).success) return fail("generic");
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) return fail("invalid");
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return fail("auth");
  const { data, error } = await supabase.rpc("send_message", {
    p_conversation_id: conversationId,
    p_body: parsed.data,
  });
  if (error || !data) {
    if (error) console.error("send message failed", error.message);
    return error ? mapSendError(error.message) : fail("generic");
  }
  const { data: row } = await supabase
    .from("messages")
    .select("id, sender_id, body, created_at")
    .eq("id", data)
    .maybeSingle();
  notifyNewMessage(data);
  refreshLists();
  return {
    ok: true as const,
    message: row ?? {
      id: data,
      sender_id: auth.user.id,
      body: parsed.data,
      created_at: new Date().toISOString(),
    },
  };
}

export async function markConversationRead(conversationId: string) {
  if (!z.uuid().safeParse(conversationId).success) return fail("generic");
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return fail("auth");
  const { error } = await supabase.rpc("mark_conversation_read", {
    p_conversation_id: conversationId,
  });
  if (error) {
    console.error("mark read failed", error.message);
    return fail("generic");
  }
  refreshLists();
  return { ok: true as const };
}
