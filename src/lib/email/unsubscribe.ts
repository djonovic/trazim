import "server-only";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

export type UnsubscribeKind = "inquiry_new" | "inquiry_reply" | "message";

export function parseUnsubscribeKind(
  value: string | null | undefined,
): UnsubscribeKind | null {
  return value === "inquiry_new" ||
    value === "inquiry_reply" ||
    value === "message"
    ? value
    : null;
}

/** Turns one kind of inquiry mail off. The token is the credential. */
export async function unsubscribeByToken(token: string, kind: string) {
  if (!z.uuid().safeParse(token).success) return false;
  if (!parseUnsubscribeKind(kind)) return false;
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("unsubscribe_email", {
      p_token: token,
      p_kind: kind,
    });
    if (error) {
      console.error("unsubscribe failed", error.message);
      return false;
    }
    return data === true;
  } catch (e) {
    console.error("unsubscribe failed", e instanceof Error ? e.message : e);
    return false;
  }
}
