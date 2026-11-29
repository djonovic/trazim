// Expo push HTTP client. Run: pnpm test:push

import { pushHref } from "../packages/shared/src/push.ts";
import { EXPO_PUSH_URL, sendExpoPush } from "../src/lib/push/send.ts";

const token = "ExponentPushToken[aaaaaaaaaaaaaaaaaaaa]";
const dead = "ExponentPushToken[bbbbbbbbbbbbbbbbbbbb]";
const inquiry = "11111111-1111-4111-8111-111111111111";
const business = "22222222-2222-4222-8222-222222222222";
const conversation = "33333333-3333-4333-8333-333333333333";

let failures = 0;
const check = (name: string, ok: boolean, extra = "") => {
  console.log(`${ok ? "✓" : "✗"} ${name}${extra ? " — " + extra : ""}`);
  if (!ok) failures++;
};

const calls: { url: string; init: RequestInit }[] = [];

function respond(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

const fetchImpl: typeof fetch = async (input, init) => {
  calls.push({ url: String(input), init: init ?? {} });
  const messages = JSON.parse(String(init?.body)) as {
    to: string;
    title?: string;
  }[];
  if (messages[0]?.title === "batch") return respond({}, 500);
  return respond({
    data: messages.map((message) =>
      message.to === dead
        ? {
            status: "error",
            message: "not registered",
            details: { error: "DeviceNotRegistered" },
          }
        : { status: "ok", id: "ticket" },
    ),
  });
};

const previous = process.env.EXPO_ACCESS_TOKEN;
delete process.env.EXPO_ACCESS_TOKEN;

const empty = await sendExpoPush([], fetchImpl);
check(
  "an empty list does not call Expo",
  empty.pruned.length === 0 && calls.length === 0,
);

const sent = await sendExpoPush(
  [
    {
      to: token,
      title: "Novi upit",
      body: "Marko",
      data: { kind: "inquiry", inquiryId: inquiry, businessId: business },
      sound: "default",
      channelId: "default",
    },
    {
      to: dead,
      title: "Novi upit",
      body: "Marko",
      data: { kind: "inquiry", inquiryId: inquiry, businessId: business },
    },
    {
      to: token,
      title: "other",
      body: "still here",
      data: { kind: "message", conversationId: conversation },
    },
  ],
  fetchImpl,
);
const first = calls[0];
const headers = new Headers(first?.init.headers);
const body = JSON.parse(String(first?.init.body)) as {
  to: string;
  title: string;
  data: { kind: string; inquiryId: string };
}[];
check(
  "the request posts the messages to Expo without an access token",
  first?.url === EXPO_PUSH_URL &&
    first.init.method === "POST" &&
    headers.get("content-type") === "application/json" &&
    !headers.has("authorization") &&
    body.length === 3 &&
    body[0]?.title === "Novi upit" &&
    body[0]?.data.kind === "inquiry" &&
    body[0]?.data.inquiryId === inquiry,
);
check(
  "only DeviceNotRegistered tokens are pruned",
  sent.pruned.length === 1 && sent.pruned[0] === dead,
);

process.env.EXPO_ACCESS_TOKEN = "expo-test-token";
await sendExpoPush([{ to: token, title: "Poruka", body: "Zdravo" }], fetchImpl);
check(
  "a set access token is sent as a bearer header",
  new Headers(calls[1]?.init.headers).get("authorization") ===
    "Bearer expo-test-token",
);
process.env.EXPO_ACCESS_TOKEN = "   ";
await sendExpoPush([{ to: token, title: "Poruka", body: "Zdravo" }], fetchImpl);
check(
  "a blank access token is left off the request",
  !new Headers(calls[2]?.init.headers).has("authorization"),
);

const many = Array.from({ length: 101 }, (_, i) => ({
  to: i === 100 ? dead : token,
  title: "batch",
  body: String(i),
}));
const batched = await sendExpoPush(many, fetchImpl);
check(
  "messages go out in batches of 100 and a failed batch prunes nothing",
  calls.length === 5 && batched.pruned.length === 0,
);

calls.length = 0;
const thrown: typeof fetch = async () => {
  throw new Error("offline");
};
const failed = await sendExpoPush(
  [{ to: dead, title: "x", body: "y" }],
  thrown,
);
check("a network error does not throw or prune", failed.pruned.length === 0);

if (previous === undefined) delete process.env.EXPO_ACCESS_TOKEN;
else process.env.EXPO_ACCESS_TOKEN = previous;

check(
  "a message opens its thread",
  pushHref("mobile", { kind: "message", conversationId: conversation }) ===
    `/chat/${conversation}` &&
    pushHref("biz", { kind: "message", conversationId: conversation }) ===
      `/chat/${conversation}`,
);
check(
  "an inquiry opens in the business app and a reply opens the seeker's list",
  pushHref("biz", {
    kind: "inquiry",
    businessId: business,
    inquiryId: inquiry,
  }) === `/b/${business}/inquiry/${inquiry}` &&
    pushHref("mobile", {
      kind: "inquiry",
      businessId: business,
      inquiryId: inquiry,
    }) === null &&
    pushHref("mobile", { kind: "reply", inquiryId: inquiry }) ===
      "/inquiries" &&
    pushHref("biz", { kind: "reply" }) === null,
);
check(
  "a payload that isn't our ids does not navigate",
  pushHref("mobile", { kind: "message", conversationId: "../admin" }) ===
    null &&
    pushHref("biz", { kind: "inquiry", businessId: business }) === null &&
    pushHref("mobile", null) === null,
);

console.log(failures ? `\n${failures} FAILED` : "\nAll checks passed");
if (failures) process.exit(1);
