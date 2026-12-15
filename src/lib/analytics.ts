import { sendGAEvent } from "@next/third-parties/google";
import { track } from "@vercel/analytics";
import { gaId } from "@/lib/env";

type ContactClickMethod =
  | "call"
  | "viber"
  | "whatsapp"
  | "email"
  | "website"
  | "instagram"
  | "message"
  | "inquiry";

/** Profile contact click, sent to Vercel and to GA4 when NEXT_PUBLIC_GA_ID is set. */
export function trackContactClick(slug: string, method: ContactClickMethod) {
  track("contact_click", { slug, method });
  if (gaId) sendGAEvent("event", "contact_click", { slug, method });
}
