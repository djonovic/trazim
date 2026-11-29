"use server";

import { z } from "zod";
import { withinRateLimit } from "@/lib/rate-limit";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Counts a profile view (pages are cached, so this runs from the browser).
 * One view per visitor, business and day.
 */
export async function trackView(businessId: string) {
  const id = z.uuid().safeParse(businessId);
  if (!id.success) return;
  // View counts need the service role. Without it the page still renders;
  // failing the server action would surface as a client error on every profile.
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) return;
  if (!(await withinRateLimit(`view:${id.data}`, 1, 86400))) return;
  const { error } = await createAdminClient().rpc("track_business_view", {
    p_business_id: id.data,
  });
  if (error) console.error("track_business_view failed", error.message);
}
