import "server-only";
import { hasLocale } from "next-intl";
import { getLocale } from "next-intl/server";
import { routing } from "@/i18n/routing";
import { createClient } from "@/lib/supabase/server";

/** Remembers the language of this request so later mail matches it. */
export async function rememberRequestLocale() {
  try {
    const locale = await getLocale();
    if (!hasLocale(routing.locales, locale)) return;
    const supabase = await createClient();
    const { data } = await supabase.auth.getUser();
    if (!data.user) return;
    await supabase
      .from("profiles")
      .update({ locale })
      .eq("id", data.user.id)
      .neq("locale", locale);
  } catch (e) {
    console.error("remember locale failed", e instanceof Error ? e.message : e);
  }
}
