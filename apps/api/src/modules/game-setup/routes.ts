// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import type { FastifyInstance, FastifyPluginAsync } from "fastify";
import type { MatchFormat } from "../../../../shared/game-setup.ts";
import { requireUser, type VerifyIdToken } from "../../auth.ts";
import { requirePermission, type FindAccountRole } from "../../authorization.ts";
import type { Database } from "../../db.ts";
import { createGameSetupRepository } from "./repository.ts";
import {
  assignmentBody,
  matchFormat,
  playoffsBody,
  poolsBody,
  roundParams,
  setupParams,
} from "./schemas.ts";
import {
  createGameSetupService,
  type Accounts,
  type AssignmentInput,
  type DivisionTeams,
  type PlayoffInput,
  type PoolsInput,
  type Tournaments,
} from "./service.ts";

type Division = { Params: { id: string; divisionId: string } };
type Round = { Params: { id: string; divisionId: string; round: string } };

type GameSetupService = ReturnType<typeof createGameSetupService>;

const base = "/:id/divisions/:divisionId/game-setup";

// Reading a division's Game set up, and saving each part of it.
const registerRoutes = (app: FastifyInstance, setup: GameSetupService) => {
  app.get<Division>(base, { schema: { params: setupParams } }, (request) =>
    setup.get(request.firebaseUid, request.params.id, request.params.divisionId),
  );

  app.put<Division & { Body: PoolsInput }>(
    `${base}/pools`,
    { schema: { params: setupParams, body: poolsBody } },
    (request) =>
      setup.savePools(
        request.firebaseUid,
        request.params.id,
        request.params.divisionId,
        request.body,
      ),
  );

  app.put<Division & { Body: AssignmentInput }>(
    `${base}/pools/assignment`,
    { schema: { params: setupParams, body: assignmentBody } },
    (request) =>
      setup.saveAssignment(
        request.firebaseUid,
        request.params.id,
        request.params.divisionId,
        request.body,
      ),
  );

  app.put<Division & { Body: PlayoffInput }>(
    `${base}/playoffs`,
    { schema: { params: setupParams, body: playoffsBody } },
    (request) =>
      setup.savePlayoffs(
        request.firebaseUid,
        request.params.id,
        request.params.divisionId,
        request.body,
      ),
  );

  app.put<Round & { Body: MatchFormat }>(
    `${base}/playoffs/rounds/:round`,
    { schema: { params: roundParams, body: matchFormat } },
    (request) =>
      setup.saveRound(
        request.firebaseUid,
        request.params.id,
        request.params.divisionId,
        request.params.round,
        request.body,
      ),
  );
};

// A division's Game set up (RALLY-79 pools, RALLY-81 playoffs), under
// /tournaments/:id/divisions/:divisionId/game-setup. Only the tournament's own
// organizer gets in, on drafts and published tournaments alike: organizers set
// up games after sign-ups close.
export const gameSetupRoutes: FastifyPluginAsync<{
  db: Database;
  verifyIdToken: VerifyIdToken;
  findRole: FindAccountRole;
  accounts: Accounts;
  tournaments: Tournaments;
  teams: DivisionTeams;
}> = async (app, { db, verifyIdToken, findRole, accounts, tournaments, teams }) => {
  const setup = createGameSetupService({
    setup: createGameSetupRepository(db),
    accounts,
    tournaments,
    teams,
  });

  // Hooks added here only apply to these routes. The service also checks the
  // caller organizes this tournament.
  app.addHook("preHandler", requireUser(verifyIdToken));
  app.addHook("preHandler", requirePermission(findRole, "tournament:create"));

  registerRoutes(app, setup);
};
