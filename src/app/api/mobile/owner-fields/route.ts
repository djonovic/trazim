import { createClient } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { supabaseAnonKey, supabaseUrl } from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Database } from "@/lib/supabase/database.types";

const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "content-type, authorization",
};

export function OPTIONS() {
  return new NextResponse(null, { status: 204, headers });
}

/**
 * Phone, messengers and email are not granted to the anon key. The panel
 * reads them with the service role; this does the same after checking the
 * caller owns the business.
 */
export async function POST(request: NextRequest) {
  const authorization = request.headers.get("authorization");
  if (!authorization?.startsWith("Bearer ")) {
    return NextResponse.json({ error: "auth" }, { status: 401, headers });
  }
  const parsed = z
    .object({ businessId: z.uuid() })
    .safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "generic" }, { status: 400, headers });
  }

  const supabase = createClient<Database>(supabaseUrl, supabaseAnonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) {
    return NextResponse.json({ error: "auth" }, { status: 401, headers });
  }

  let admin;
  try {
    admin = createAdminClient();
  } catch {
    return NextResponse.json({ error: "generic" }, { status: 503, headers });
  }
  const { data } = await admin
    .from("businesses")
    .select("phone, viber, whatsapp, email, moderation_note")
    .eq("id", parsed.data.businessId)
    .eq("owner_id", auth.user.id)
    .maybeSingle();
  if (!data) {
    return NextResponse.json({ error: "generic" }, { status: 404, headers });
  }
  return NextResponse.json(
    {
      phone: data.phone,
      viber: data.viber,
      whatsapp: data.whatsapp,
      email: data.email,
      moderation_note: data.moderation_note,
    },
    { headers },
  );
}
