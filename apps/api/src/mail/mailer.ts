// Outgoing email (password reset links). Resend in deployed environments; in
// development and tests, messages go to a folder or the console instead.
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { Logger } from "@nestjs/common";
import type { Config } from "../config.js";

export type Mail = { to: string; subject: string; text: string; html: string };
export type Mailer = { send(mail: Mail): Promise<void> };
export const MAILER = Symbol("MAILER");

const log = new Logger("Mailer");

/** https://resend.com/docs/api-reference/emails/send-email */
export function resendMailer(apiKey: string, from: string, fetchFn: typeof fetch = fetch): Mailer {
  return {
    async send(mail) {
      const res = await fetchFn("https://api.resend.com/emails", {
        method: "POST",
        headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
        body: JSON.stringify({ from, to: [mail.to], subject: mail.subject, text: mail.text, html: mail.html }),
        signal: AbortSignal.timeout(10_000),
      });
      // Never log the body we sent: it holds the reset link.
      if (!res.ok) throw new Error(`Resend answered HTTP ${res.status}: ${(await res.text()).slice(0, 300)}`);
    },
  };
}

/** Each message as a JSON file (the browser e2e reads the newest one). */
export function outboxMailer(dir: string): Mailer {
  return {
    async send(mail) {
      await mkdir(dir, { recursive: true });
      await writeFile(join(dir, `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.json`), JSON.stringify(mail));
    },
  };
}

export function mailerFor(config: Config): Mailer {
  const m = config.mail;
  if (m.resendApiKey) return resendMailer(m.resendApiKey, m.from);
  if (m.outboxDir) return outboxMailer(m.outboxDir);
  if (!config.production) return { send: async (mail) => log.log(`(not sent: no RESEND_API_KEY) to ${mail.to}: ${mail.subject}\n${mail.text}`) };
  // Deployed without a key: say so, but never write a reset link to the logs.
  return { send: async (mail) => log.warn(`Email not sent (RESEND_API_KEY is unset): "${mail.subject}"`) };
}
