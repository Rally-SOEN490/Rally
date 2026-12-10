// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

// Starts the API. Run it with `npm run dev`. This file only connects the pieces;
// tests build the API with buildApp() instead.
import "dotenv/config";
import { buildApp } from "./app.ts";
import { firebaseTokenVerifier } from "./auth.ts";
import { loadConfig } from "./config.ts";
import { connectDatabase } from "./db.ts";
import { createEmailOutbox } from "./modules/email/outbox.ts";
import { createEmailSender, emailTransport } from "./modules/email/sender.ts";
import { reviewLinkLifetimeMs } from "./modules/organizer-applications/review-link.ts";
import { createProfilePhotoStorage } from "./modules/users/photo-storage.ts";

const config = loadConfig(process.env);
const db = connectDatabase(config.databaseUrl);
const photos = config.r2 ? createProfilePhotoStorage(config.r2) : undefined;

// Without a Resend key or EMAIL_DELIVERY=log there is no transport: nothing is
// sent or printed, and organizer applications are turned off below.
const transport = emailTransport(config.email, console.log);
const emails = createEmailSender({
  outbox: createEmailOutbox(db),
  transport,
  // Even with no transport, emails older than a review link are given up on,
  // so their links are cleared and never sent after they expire.
  maxAgeMs: reviewLinkLifetimeMs,
  onError: (id, error) => app.log.warn({ emailId: id, err: error }, "Email not sent; will retry"),
});
const deliverEmails = () =>
  void emails.deliverDue().catch((error) => app.log.error(error, "Email sender failed"));

const app = await buildApp({
  db,
  verifyIdToken: firebaseTokenVerifier(config.firebaseProjectId),
  corsOrigins: config.corsOrigins,
  photos,
  logger: true,
  organizerApplications: {
    open: transport !== null,
    reviewerEmails: config.organizerReviewerEmails,
    appUrl: config.appUrl,
    onEmailsQueued: deliverEmails,
  },
});

if (config.organizerReviewerEmails.length === 0)
  app.log.warn("ORGANIZER_REVIEWER_EMAILS is empty: nobody is emailed organizer applications.");
if (config.email.delivery === "log")
  app.log.warn(
    "EMAIL_DELIVERY=log: emails, including review links, are printed here instead of sent. Local development only.",
  );
if (config.email.delivery === "off")
  app.log.warn(
    "Organizer applications are turned off: no email can go out. Set RESEND_API_KEY to send emails, or EMAIL_DELIVERY=log in your own .env to print them here.",
  );

// Retries emails that failed, sends any left over from before a restart, and
// gives up on old ones.
const emailTimer = setInterval(deliverEmails, 30_000);
deliverEmails();

app.addHook("onClose", async () => {
  clearInterval(emailTimer);
  await emails.deliverDue().catch(() => undefined);
  await db.$disconnect();
});

// On Ctrl+C or a redeploy, finish open requests and close database connections first.
for (const signal of ["SIGINT", "SIGTERM"]) process.once(signal, () => void app.close());

// 0.0.0.0 lets phones and emulators on your network reach the API, not just this computer.
await app.listen({ port: config.port, host: "0.0.0.0" });
