// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

export type Config = {
  databaseUrl: string;
  firebaseProjectId: string;
  port: number;
  corsOrigins: string[];
  r2: {
    accountId: string;
    accessKeyId: string;
    secretAccessKey: string;
    bucketName: string;
  } | null;
  // How emails go out. See readEmailSettings.
  email:
    | { delivery: "resend"; resendApiKey: string; from: string }
    | { delivery: "log" }
    | { delivery: "off" };
  // Who receives organizer applications. Empty means nobody is emailed.
  organizerReviewerEmails: string[];
  // The web app's address, used for links in emails.
  appUrl: string;
};

// Loose on purpose: Resend does the real check. This catches typos like a missing "@".
// Equivalent to /^[^\s@,]+@[^\s@,]+\.[^\s@,]+$/ but runs in linear time (no backtracking).
const looksLikeEmail = (value: string) => {
  if (/[\s,]/.test(value)) return false;
  const at = value.indexOf("@");
  // Exactly one "@", with something before it.
  if (at < 1 || at !== value.lastIndexOf("@")) return false;
  const domain = value.slice(at + 1);
  // A "." that has at least one character on each side.
  const dot = domain.indexOf(".", 1);
  return dot !== -1 && dot < domain.length - 1;
};

// Removes any number of trailing "/" characters in a single pass.
const trimTrailingSlashes = (value: string) => {
  let end = value.length;
  while (end > 0 && value[end - 1] === "/") end--;
  return value.slice(0, end);
};

const readEmailList = (name: string, value: string | undefined) => {
  const emails = (value ?? "")
    .split(",")
    .map((email) => email.trim())
    .filter(Boolean);
  const invalid = emails.filter((email) => !looksLikeEmail(email));
  if (invalid.length > 0)
    throw new Error(`${name} has an invalid email address: ${invalid.join(", ")}`);
  return emails;
};

// Emails contain review links, and a review link is enough to approve someone,
// so printing them in the log is opt-in: a developer sets EMAIL_DELIVERY=log in
// their own .env. With neither a Resend key nor that opt-in, no email goes out
// and organizer applications are turned off. Production must send for real.
const readEmailSettings = (env: NodeJS.ProcessEnv): Config["email"] => {
  const apiKey = env.RESEND_API_KEY;
  const delivery = env.EMAIL_DELIVERY;
  if (delivery && delivery !== "log")
    throw new Error(`EMAIL_DELIVERY can only be "log" or empty, not "${delivery}".`);
  if (apiKey && delivery) throw new Error("Set RESEND_API_KEY or EMAIL_DELIVERY=log, not both.");
  if (env.NODE_ENV === "production" && !apiKey)
    throw new Error(
      "RESEND_API_KEY is missing. In production it is required, and EMAIL_DELIVERY=log isn't allowed: printed emails contain review links.",
    );
  if (apiKey)
    return {
      delivery: "resend",
      resendApiKey: apiKey,
      // Resend's test sender. It only delivers to the Resend account's own address;
      // set EMAIL_FROM to an address on a verified domain to email anyone.
      from: env.EMAIL_FROM || "Rally <onboarding@resend.dev>",
    };
  return { delivery: delivery ? "log" : "off" };
};

// Reads the API's settings from environment variables (locally, from the .env file).
export const loadConfig = (env: NodeJS.ProcessEnv): Config => {
  const required = (name: string) => {
    const value = env[name];
    if (!value) throw new Error(`${name} is missing. Copy .env.example to .env and fill it in.`);
    return value;
  };

  const r2Names = ["R2_ACCOUNT_ID", "R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY", "R2_BUCKET_NAME"];
  const configuredR2Names = r2Names.filter((name) => Boolean(env[name]));
  if (configuredR2Names.length > 0 && configuredR2Names.length < r2Names.length)
    throw new Error("R2 settings are incomplete. Configure all R2_* values or leave them blank.");

  return {
    databaseUrl: required("DATABASE_URL"),
    firebaseProjectId: required("FIREBASE_PROJECT_ID"),
    port: Number(env.PORT ?? 3000),
    corsOrigins: (env.CORS_ORIGINS ?? "http://localhost:8081").split(","),
    r2:
      configuredR2Names.length === 0
        ? null
        : {
            accountId: env.R2_ACCOUNT_ID!,
            accessKeyId: env.R2_ACCESS_KEY_ID!,
            secretAccessKey: env.R2_SECRET_ACCESS_KEY!,
            bucketName: env.R2_BUCKET_NAME!,
          },
    email: readEmailSettings(env),
    organizerReviewerEmails: readEmailList(
      "ORGANIZER_REVIEWER_EMAILS",
      env.ORGANIZER_REVIEWER_EMAILS,
    ),
    appUrl: trimTrailingSlashes(env.APP_URL || "http://localhost:8081"),
  };
};
