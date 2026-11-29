const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function uuid(value: unknown): value is string {
  return typeof value === "string" && UUID.test(value);
}

/**
 * Screen a notification tap should open. Anything that isn't one of our
 * ids stays closed, so a crafted payload can't navigate somewhere else.
 */
export function pushHref(
  app: "mobile" | "biz",
  data: Record<string, unknown> | null | undefined,
): string | null {
  if (!data) return null;
  if (data.kind === "message" && uuid(data.conversationId)) {
    return `/chat/${data.conversationId}`;
  }
  if (
    app === "biz" &&
    data.kind === "inquiry" &&
    uuid(data.businessId) &&
    uuid(data.inquiryId)
  ) {
    return `/b/${data.businessId}/inquiry/${data.inquiryId}`;
  }
  if (app === "mobile" && data.kind === "reply") return "/inquiries";
  return null;
}
