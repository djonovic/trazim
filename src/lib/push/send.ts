export const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send";

const BATCH = 100;

export type ExpoPushMessage = {
  to: string;
  title: string;
  body: string;
  data?: Record<string, string>;
  sound?: "default";
  channelId?: string;
};

type ExpoPushTicket = {
  status?: string;
  details?: { error?: string };
};

/**
 * Posts to the Expo push service. Tokens Expo reports as
 * DeviceNotRegistered are returned so the caller can delete them.
 * Never throws: a failed request leaves those tokens in place.
 */
export async function sendExpoPush(
  messages: ExpoPushMessage[],
  fetchImpl: typeof fetch = fetch,
): Promise<{ pruned: string[] }> {
  const pruned: string[] = [];
  if (messages.length === 0) return { pruned };

  const headers: Record<string, string> = {
    Accept: "application/json",
    "Accept-Encoding": "gzip, deflate",
    "Content-Type": "application/json",
  };
  const access = process.env.EXPO_ACCESS_TOKEN?.trim();
  if (access) headers.Authorization = `Bearer ${access}`;

  for (let i = 0; i < messages.length; i += BATCH) {
    const batch = messages.slice(i, i + BATCH);
    try {
      const res = await fetchImpl(EXPO_PUSH_URL, {
        method: "POST",
        headers,
        body: JSON.stringify(batch),
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) {
        console.error("expo push failed", res.status);
        continue;
      }
      const json = (await res.json()) as {
        data?: ExpoPushTicket | ExpoPushTicket[];
      };
      const tickets = Array.isArray(json.data)
        ? json.data
        : json.data
          ? [json.data]
          : [];
      tickets.forEach((ticket, index) => {
        if (ticket?.details?.error !== "DeviceNotRegistered") return;
        const token = batch[index]?.to;
        if (token) pruned.push(token);
      });
    } catch (e) {
      console.error("expo push failed", e instanceof Error ? e.message : e);
    }
  }
  return { pruned };
}
