"use server";

import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const prefFields = [
  "email_new_inquiries",
  "email_inquiry_replies",
  "email_messages",
] as const;
type PrefField = (typeof prefFields)[number];

/** Turns one kind of inquiry mail on or off for the signed-in person. */
export async function updateEmailPref(field: PrefField, enabled: boolean) {
  if (!prefFields.includes(field) || typeof enabled !== "boolean")
    return { ok: false as const };
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return { ok: false as const };
  const patch =
    field === "email_new_inquiries"
      ? { email_new_inquiries: enabled }
      : field === "email_inquiry_replies"
        ? { email_inquiry_replies: enabled }
        : { email_messages: enabled };
  const { error } = await supabase
    .from("profiles")
    .update(patch)
    .eq("id", data.user.id);
  return { ok: !error };
}

const nameSchema = z.string().trim().min(2).max(80);

/** Saves the display name to the profile (shown on reviews as "Marko P."). */
export async function updateName(name: string) {
  const parsed = nameSchema.safeParse(name);
  if (!parsed.success) return { ok: false as const };

  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return { ok: false as const };

  const [{ error }] = await Promise.all([
    supabase
      .from("profiles")
      .update({ full_name: parsed.data })
      .eq("id", data.user.id),
    supabase.auth.updateUser({ data: { full_name: parsed.data } }),
  ]);
  return { ok: !error };
}
