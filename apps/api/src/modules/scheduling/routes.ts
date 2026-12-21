// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import type { FastifyPluginAsync } from "fastify";
import { requireUser, type VerifyIdToken } from "../../auth.ts";
import { requirePermission, type FindAccountRole } from "../../authorization.ts";
import type { Database } from "../../db.ts";
import { createScheduleRepository } from "./repository.ts";
import { changeBody, generateBody, publishBody, scheduleParams } from "./schemas.ts";
import {
  createPublishedSchedule,
  createScheduleService,
  type Accounts,
  type ChangeInput,
  type GenerateInput,
  type PublishInput,
  type Setups,
  type Tournaments,
} from "./service.ts";

type Tournament = { Params: { id: string } };

// A tournament's schedule (RALLY-83), under /tournaments/:id/schedule. The
// divisions share the tournament's courts, so there is one schedule per
// tournament. Only the tournament's own organizer gets in.
export const scheduleRoutes: FastifyPluginAsync<{
  db: Database;
  verifyIdToken: VerifyIdToken;
  findRole: FindAccountRole;
  accounts: Accounts;
  tournaments: Tournaments;
  setups: Setups;
}> = async (app, { db, verifyIdToken, findRole, accounts, tournaments, setups }) => {
  const schedule = createScheduleService({
    schedules: createScheduleRepository(db),
    accounts,
    tournaments,
    setups,
  });

  // Hooks added here only apply to these routes. The service also checks the
  // caller organizes this tournament.
  app.addHook("preHandler", requireUser(verifyIdToken));
  app.addHook("preHandler", requirePermission(findRole, "tournament:create"));

  app.get<Tournament>("/:id/schedule", { schema: { params: scheduleParams } }, (request) =>
    schedule.get(request.firebaseUid, request.params.id),
  );

  app.post<Tournament & { Body: GenerateInput }>(
    "/:id/schedule/generate",
    {
      schema: { params: scheduleParams, body: generateBody },
      config: { rateLimit: { max: 5, timeWindow: "1 minute" } },
    },
    (request) => schedule.generate(request.firebaseUid, request.params.id, request.body),
  );

  // Move a match (RALLY-216), or preview what moving it would break.
  app.post<Tournament & { Body: ChangeInput }>(
    "/:id/schedule/changes",
    { schema: { params: scheduleParams, body: changeBody } },
    (request) => schedule.change(request.firebaseUid, request.params.id, request.body),
  );

  // Publish the draft (RALLY-217), replacing what players saw before.
  app.post<Tournament & { Body: PublishInput }>(
    "/:id/schedule/publish",
    { schema: { params: scheduleParams, body: publishBody } },
    (request) => schedule.publish(request.firebaseUid, request.params.id, request.body),
  );
};

// The published schedule (RALLY-217), for any signed-in user, under
// /tournaments/:id/schedule/published. Registered on its own: the organizer
// routes above need the organizer permission.
export const publishedScheduleRoutes: FastifyPluginAsync<{
  db: Database;
  verifyIdToken: VerifyIdToken;
  tournaments: Tournaments;
  setups: Setups;
}> = async (app, { db, verifyIdToken, tournaments, setups }) => {
  const published = createPublishedSchedule({
    schedules: createScheduleRepository(db),
    tournaments,
    setups,
  });
  app.addHook("preHandler", requireUser(verifyIdToken));
  app.get<Tournament>(
    "/:id/schedule/published",
    { schema: { params: scheduleParams } },
    (request) => published(request.params.id),
  );
};
