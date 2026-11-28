import { unsubscribeByToken } from "@/lib/email/unsubscribe";

/** One-click unsubscribe for mail clients (RFC 8058). GET does nothing. */
export async function POST(request: Request) {
  const url = new URL(request.url);
  const ok = await unsubscribeByToken(
    url.searchParams.get("token") ?? "",
    url.searchParams.get("kind") ?? "",
  );
  return new Response(ok ? "unsubscribed" : "invalid", {
    status: ok ? 200 : 400,
  });
}
