import { createClient } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { notifyInquiryReply } from "@/lib/email/notify";
import { supabaseAnonKey, supabaseUrl } from "@/lib/env";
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
 * The Biz app writes the reply with the owner's session. This sends the same
 * email the website sends, after checking that reply exists for the caller.
 */
export async function POST(request: NextRequest) {
  const authorization = request.headers.get("authorization");
  if (!authorization?.startsWith("Bearer ")) {
    return NextResponse.json({ error: "auth" }, { status: 401, headers });
  }
  const parsed = z
    .object({ inquiryId: z.uuid(), businessId: z.uuid() })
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
  const { data: row } = await supabase
    .from("inquiry_responses")
    .select("inquiry_id")
    .eq("inquiry_id", parsed.data.inquiryId)
    .eq("business_id", parsed.data.businessId)
    .maybeSingle();
  if (!row) {
    return NextResponse.json({ error: "generic" }, { status: 404, headers });
  }
  notifyInquiryReply(parsed.data.inquiryId, parsed.data.businessId);
  return NextResponse.json({ ok: true }, { headers });
}
