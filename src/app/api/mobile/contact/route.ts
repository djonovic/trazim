import { NextResponse, type NextRequest } from "next/server";
import { revealContact } from "@/app/actions/contact";

const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "content-type, authorization",
};

export function OPTIONS() {
  return new NextResponse(null, { status: 204, headers });
}

/** Same reveal path as the website: one value, counted, rate-limited by IP. */
export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => null)) as {
    businessId?: unknown;
    kind?: unknown;
  } | null;
  if (
    !body ||
    typeof body.businessId !== "string" ||
    typeof body.kind !== "string"
  ) {
    return NextResponse.json({ error: "generic" }, { status: 400, headers });
  }
  const result = await revealContact(body.businessId, body.kind);
  if ("error" in result) {
    return NextResponse.json(result, {
      status: result.error === "limit" ? 429 : 400,
      headers,
    });
  }
  return NextResponse.json(result, { headers });
}
