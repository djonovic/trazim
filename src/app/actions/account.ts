"use server";

import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const prefFields = [
  "email_new_inquiries",
  "email_inquiry_replies",
  "email_messages",
  "push_new_inquiries",
  "push_inquiry_replies",
  "push_messages",
] as const;
type PrefField = (typeof prefFields)[number];

function prefPatch(field: PrefField, enabled: boolean) {
  switch (field) {
    case "email_new_inquiries":
      return { email_new_inquiries: enabled };
    case "email_inquiry_replies":
      return { email_inquiry_replies: enabled };
    case "email_messages":
      return { email_messages: enabled };
    case "push_new_inquiries":
      return { push_new_inquiries: enabled };
    case "push_inquiry_replies":
      return { push_inquiry_replies: enabled };
    case "push_messages":
      return { push_messages: enabled };
  }
}

/** Turns one kind of mail or phone alert on or off for the signed-in person. */
export async function updateEmailPref(field: PrefField, enabled: boolean) {
  if (!prefFields.includes(field) || typeof enabled !== "boolean")
    return { ok: false as const };
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return { ok: false as const };
  const { error } = await supabase
    .from("profiles")
    .update(prefPatch(field, enabled))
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
