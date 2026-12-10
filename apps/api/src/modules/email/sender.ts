// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import type { Config } from "../../config.ts";
import type { EmailOutbox, QueuedEmail } from "./outbox.ts";

// Sends one email. Throws if it wasn't accepted, so the sender tries again later.
export type EmailTransport = (email: QueuedEmail) => Promise<void>;

// Sends through Resend's HTTP API. The outbox ID is the idempotency key, so if a
// retry repeats an email Resend already accepted, Resend doesn't send it twice.
export const resendTransport =
  (apiKey: string, from: string, fetchImpl: typeof fetch = fetch): EmailTransport =>
  async (email) => {
    const response = await fetchImpl("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "Idempotency-Key": email.id,
      },
      body: JSON.stringify({
        from,
        to: [email.recipient],
        subject: email.subject,
        text: email.body,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    // Only the status: the response never contains the key, but keep logs plain.
    if (!response.ok) throw new Error(`Resend answered ${response.status}`);
  };

// For local development, only when the developer sets EMAIL_DELIVERY=log: prints
// the email instead. The email can contain a review link, so nothing is printed
// without that opt-in (see loadConfig), and production refuses it.
export const logTransport =
  (print: (text: string) => void): EmailTransport =>
  async (email) =>
    print(
      [
        "────── Email not sent (EMAIL_DELIVERY=log) ───────",
        `To: ${email.recipient}`,
        `Subject: ${email.subject}`,
        "",
        email.body,
        "──────────────────────────────────────────────────",
      ].join("\n"),
    );

// The transport for the configured delivery, or null when emails are off: then
// nothing is sent or printed, and organizer applications are turned off.
export const emailTransport = (
  settings: Config["email"],
  print: (text: string) => void,
): EmailTransport | null => {
  if (settings.delivery === "resend") return resendTransport(settings.resendApiKey, settings.from);
  if (settings.delivery === "log") return logTransport(print);
  return null;
};

const batchSize = 10;
export const maxAttempts = 8;

// 1, 2, 4… minutes after each failed attempt, at most an hour.
export const retryDelayMs = (attempts: number) => Math.min(2 ** (attempts - 1), 60) * 60_000;

type SenderOptions = {
  outbox: EmailOutbox;
  // Null when emails are off: nothing is sent, but old emails are still given up on.
  transport: EmailTransport | null;
  // An email still unsent this long after it was queued is given up on and its
  // body cleared, so a link in it isn't kept, or sent once it has expired.
  maxAgeMs: number;
  now?: () => Date;
  // Told about each failed attempt. Gets the outbox ID, never the email itself.
  onError?: (id: string, error: unknown) => void;
};

const giveUpOnOldEmails = ({ outbox, maxAgeMs, now = () => new Date() }: SenderOptions) => {
  const time = now();
  return outbox.failUnsentBefore(
    new Date(time.getTime() - maxAgeMs),
    time,
    "Not sent in time: any link in it has expired",
  );
};

// Sends one batch of due emails. Returns how many it claimed.
const deliverBatch = async (
  transport: EmailTransport,
  { outbox, now = () => new Date(), onError = () => {} }: SenderOptions,
) => {
  const emails = await outbox.claimDue(now(), batchSize);
  for (const email of emails) {
    try {
      await transport(email);
      await outbox.markSent(email.id, now());
    } catch (error) {
      onError(email.id, error);
      const message = (error instanceof Error ? error.message : String(error)).slice(0, 500);
      if (email.attempts >= maxAttempts) await outbox.markFailed(email.id, now(), message);
      else {
        const nextAttemptAt = new Date(now().getTime() + retryDelayMs(email.attempts));
        await outbox.markRetry(email.id, nextAttemptAt, message);
      }
    }
  }
  return emails.length;
};

export const createEmailSender = (options: SenderOptions) => {
  let running: Promise<void> | null = null;
  let callsWhileRunning = false;

  return {
    // Gives up on emails that are too old, then sends every email that is due.
    // Safe to call often and from several places: a call made while a run is
    // going on doesn't start a second one; the run goes round once more
    // instead, so it also sends what was queued meanwhile.
    deliverDue: () => {
      if (running) {
        callsWhileRunning = true;
        return running;
      }
      running = (async () => {
        try {
          const { transport } = options;
          do {
            callsWhileRunning = false;
            await giveUpOnOldEmails(options);
            if (transport) while ((await deliverBatch(transport, options)) === batchSize);
          } while (callsWhileRunning);
        } finally {
          running = null;
        }
      })();
      return running;
    },
  };
};

export type EmailSender = ReturnType<typeof createEmailSender>;
