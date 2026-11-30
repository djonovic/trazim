import "server-only";
import { mkdir, writeFile } from "node:fs/promises";
import { isUsernameEmail } from "@trazim/shared";

const FROM = "Tražim <obavjestenja@trazim.me>";

export type OutboundMail = {
  to: string;
  subject: string;
  html: string;
  text: string;
  unsubscribeUrl: string;
};

/** True when this process should attempt a send (or a dev log). */
export function willSendMail() {
  if (process.env.RESEND_API_KEY) return true;
  return process.env.NODE_ENV !== "production";
}

/**
 * Resend when RESEND_API_KEY is set. Otherwise the message is printed in
 * development and dropped in production. Never throws.
 */
export async function deliverEmail(message: OutboundMail): Promise<boolean> {
  if (isUsernameEmail(message.to)) {
    console.error("refusing mail to a username account");
    return false;
  }
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    if (process.env.NODE_ENV === "production") return false;
    console.info(
      `[email] to=${message.to} subject=${message.subject}\n${message.text}\n${message.html}`,
    );
    try {
      const dir = "/tmp/trazim-emails";
      await mkdir(dir, { recursive: true });
      const stamp = new Date().toISOString().replace(/[:.]/g, "-");
      await writeFile(`${dir}/${stamp}.html`, message.html, "utf8");
    } catch (e) {
      console.error("email preview failed", e instanceof Error ? e.message : e);
    }
    return true;
  }

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM || FROM,
        to: [message.to],
        subject: message.subject,
        html: message.html,
        text: message.text,
        headers: {
          "List-Unsubscribe": `<${message.unsubscribeUrl}>`,
          "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
        },
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) {
      console.error("resend failed", res.status);
      return false;
    }
    return true;
  } catch (e) {
    console.error("resend failed", e instanceof Error ? e.message : e);
    return false;
  }
}
