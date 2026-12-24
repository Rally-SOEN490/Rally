// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import cors from "@fastify/cors";
import multipart from "@fastify/multipart";
import rateLimit from "@fastify/rate-limit";
import Fastify, {
  type FastifyError,
  type FastifyInstance,
  type FastifyReply,
  type FastifyRequest,
} from "fastify";
import type { VerifyIdToken } from "./auth.ts";
import type { Database } from "./db.ts";
import type { ProfilePhotoStorage } from "./modules/users/photo-storage.ts";
import { healthRoutes } from "./health.ts";
import { syncBadgeCatalog } from "./modules/badges/repository.ts";
import { createGameSetupProgress, createScheduleSetupLookup } from "./modules/game-setup/lookup.ts";
import { gameSetupRoutes } from "./modules/game-setup/routes.ts";
import { createNotify, type Notify } from "./modules/notifications/notify.ts";
import { createNotificationRepository } from "./modules/notifications/repository.ts";
import { notificationRoutes } from "./modules/notifications/routes.ts";
import { organizerApplicationRoutes } from "./modules/organizer-applications/routes.ts";
import { scheduleRoutes } from "./modules/scheduling/routes.ts";
import {
  createDivisionTeamLookup,
  createTeamLeaver,
  createTeamLookup,
} from "./modules/teams/lookup.ts";
import { teamRoutes } from "./modules/teams/routes.ts";
import { tournamentRoutes } from "./modules/tournaments/routes.ts";
import { createGameSetupTournamentLookup } from "./modules/tournaments/game-setup-lookup.ts";
import { createScheduleTournamentLookup } from "./modules/tournaments/schedule-lookup.ts";
import { createSignUpLookup } from "./modules/tournaments/sign-up-lookup.ts";
import { createUserRepository } from "./modules/users/repository.ts";
import { userRoutes } from "./modules/users/routes.ts";

export type AppOptions = {
  db: Database;
  verifyIdToken: VerifyIdToken;
  // Web addresses allowed to call the API from a browser.
  corsOrigins: string[];
  photos?: ProfilePhotoStorage;
  logger?: boolean;
  organizerApplications?: {
    // False turns new applications off, because no email could go out (no
    // Resend key and no EMAIL_DELIVERY=log). True when left out.
    open?: boolean;
    // Who is emailed each application.
    reviewerEmails: string[];
    // The web app's address, for the review link.
    appUrl: string;
    // Sends queued emails now instead of waiting for the next check.
    onEmailsQueued?: () => void;
  };
};

// Browsers only send the request methods listed here. PUT replaces a
// division's pools, assignment or playoff (Game set up).
const allowedMethods = ["GET", "POST", "PUT", "PATCH", "DELETE"];

// The app shows `message` to the user, so keep it short and never send
// internal details (database errors name our tables). The log keeps the details.
// A server error (5xx) is shown only when the code that throws it marks it
// `expose: true`, such as the 503 for a feature this server turned off on purpose.
const sendError = (
  error: FastifyError & { expose?: boolean },
  request: FastifyRequest,
  reply: FastifyReply,
) => {
  if (error.validation)
    return reply.code(400).send({ message: "Some of the details you sent aren't valid." });
  const statusCode = error.statusCode ?? 500;
  if (statusCode < 500 || error.expose === true)
    return reply.code(statusCode).send({ message: error.message });
  request.log.error(error);
  return reply.code(500).send({ message: "Something went wrong on our side. Please try again." });
};

type SharedDependencies = {
  db: Database;
  verifyIdToken: VerifyIdToken;
  users: ReturnType<typeof createUserRepository>;
  notify: Notify;
};

// Tournaments, their teams, Game set up and schedule, all under /tournaments. The
// modules talk to each other only through the small interfaces passed in here.
const registerTournamentModules = async (
  app: FastifyInstance,
  { db, verifyIdToken, users, notify }: SharedDependencies,
) => {
  const divisionTeams = createDivisionTeamLookup(db);
  await app.register(tournamentRoutes, {
    db,
    verifyIdToken,
    accounts: { findAccount: users.findAccount },
    teams: createTeamLookup(db),
    gameSetup: createGameSetupProgress(db, divisionTeams),
    findRole: users.findRoleByFirebaseUid,
    notify,
    prefix: "/tournaments",
  });
  // Teams live in their own module, under the same /tournaments addresses.
  await app.register(teamRoutes, {
    db,
    verifyIdToken,
    accounts: { findAccount: users.findAccount },
    tournaments: createSignUpLookup(db),
    notify,
    prefix: "/tournaments",
  });
  // A division's pools and playoffs (RALLY-79, RALLY-81), also under /tournaments.
  await app.register(gameSetupRoutes, {
    db,
    verifyIdToken,
    findRole: users.findRoleByFirebaseUid,
    accounts: { findAccount: users.findAccount },
    tournaments: createGameSetupTournamentLookup(db),
    teams: divisionTeams,
    prefix: "/tournaments",
  });
  // A tournament's schedule (RALLY-83), built from its divisions' Game set up.
  await app.register(scheduleRoutes, {
    db,
    verifyIdToken,
    findRole: users.findRoleByFirebaseUid,
    accounts: { findAccount: users.findAccount },
    tournaments: createScheduleTournamentLookup(db),
    setups: createScheduleSetupLookup(db, divisionTeams),
    prefix: "/tournaments",
  });
};

// Builds the API without starting it, so tests can send it requests with app.inject().
export const buildApp = async ({
  db,
  verifyIdToken,
  corsOrigins,
  photos,
  logger = false,
  organizerApplications = { reviewerEmails: [], appUrl: "http://localhost:8081" },
}: AppOptions) => {
  // Saves the badge list once here, so both the server and the tests have it
  // and profile loads don't have to.
  await syncBadgeCatalog(db);
  const app = Fastify({ logger });
  await app.register(cors, { origin: corsOrigins, methods: allowedMethods });
  await app.register(multipart, { limits: { files: 1, fileSize: 5 * 1024 * 1024 } });
  await app.register(rateLimit, {
    global: false,
    hook: "preHandler",
    keyGenerator: (request) =>
      `${request.firebaseUid}:${new URL(request.url, "http://localhost").pathname}`,
  });
  app.decorateRequest("firebaseUid", "");

  app.setErrorHandler(sendError);

  await app.register(healthRoutes, { db });
  await app.register(userRoutes, {
    db,
    verifyIdToken,
    photos,
    teams: createTeamLeaver(db),
    prefix: "/users",
  });
  const users = createUserRepository(db);
  // Modules save notifications with this, inside their own transactions
  // (RALLY-311). The notifications routes read them back for the person.
  const notify = createNotify(createNotificationRepository(db));
  await app.register(notificationRoutes, {
    db,
    verifyIdToken,
    accounts: { findAccount: users.findAccount },
    prefix: "/notifications",
  });
  await app.register(organizerApplicationRoutes, {
    db,
    verifyIdToken,
    applicants: {
      findApplicant: users.findAccount,
      promoteToOrganizer: users.promoteToOrganizer,
    },
    notify,
    ...organizerApplications,
    prefix: "/organizer-applications",
  });
  await registerTournamentModules(app, { db, verifyIdToken, users, notify });
  return app;
};
