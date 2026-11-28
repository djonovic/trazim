"use server";

import { hasLocale } from "next-intl";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getPathname } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { unsubscribeByToken } from "@/lib/email/unsubscribe";

/** Confirm button on the public unsubscribe page. No session required. */
export async function confirmUnsubscribe(formData: FormData) {
  const token = String(formData.get("token") ?? "");
  const kind = String(formData.get("kind") ?? "");
  const localeRaw = String(formData.get("locale") ?? "");
  const locale = hasLocale(routing.locales, localeRaw)
    ? localeRaw
    : routing.defaultLocale;
  const ok = await unsubscribeByToken(token, kind);
  const parsed = z.uuid().safeParse(token);
  const tokenForPath = parsed.success
    ? parsed.data
    : "00000000-0000-4000-8000-000000000000";
  const path = getPathname({
    locale,
    href: {
      pathname: "/odjava-mejlova/[token]",
      params: { token: tokenForPath },
    },
  });
  redirect(
    `${path}?k=${encodeURIComponent(kind)}&status=${ok ? "done" : "invalid"}`,
  );
}
