import "server-only";
import { dbError } from "@/lib/supabase/errors";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/lib/supabase/database.types";

export type ConversationSummary =
  Database["public"]["Functions"]["my_conversations"]["Returns"][number];

export type ChatMessage = {
  id: string;
  sender_id: string;
  body: string;
  created_at: string;
};

export async function listMyConversations() {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("my_conversations");
  if (error) {
    console.error(dbError(error, "my_conversations").message);
    return [];
  }
  return data ?? [];
}

export async function listMessages(conversationId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("messages")
    .select("id, sender_id, body, created_at")
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: true });
  if (error) {
    console.error(dbError(error, "messages").message);
    return [];
  }
  return data ?? [];
}
