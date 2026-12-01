// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import type { FastifyInstance, FastifyPluginAsync } from "fastify";
import { requireUser, type VerifyIdToken } from "../../auth.ts";
import type { Database } from "../../db.ts";
import { createJoinRequestRepository } from "./join-request-repository.ts";
import type { Answer } from "./join-requests.ts";
import { createTeamRepository } from "./repository.ts";
import {
  joinRequestBody,
  requestParams,
  signUpBody,
  teamChangeBody,
  teamParams,
  tournamentParams,
} from "./schemas.ts";
import { createTeamService, type Accounts, type SignUpInput, type Tournaments } from "./service.ts";

type TeamId = { Params: { id: string; teamId: string } };
type RequestId = { Params: { id: string; teamId: string; requestId: string } };
type TeamService = ReturnType<typeof createTeamService>;

// The team page, its "Open to join requests" switch, and join requests
// (RALLY-46, RALLY-38).
const registerTeamPageRoutes = (app: FastifyInstance, teams: TeamService) => {
  // A team's page (RALLY-46): its players, and for its captain the waiting
  // join requests.
  app.get<TeamId>("/:id/teams/:teamId", { schema: { params: teamParams } }, (request) =>
    teams.getTeam(request.firebaseUid, request.params.id, request.params.teamId),
  );

  // The captain turns "Open to join requests" on or off (RALLY-38).
  app.patch<TeamId & { Body: { openToJoinRequests: boolean } }>(
    "/:id/teams/:teamId",
    { schema: { params: teamParams, body: teamChangeBody } },
    (request) =>
      teams.setOpen(
        request.firebaseUid,
        request.params.id,
        request.params.teamId,
        request.body.openToJoinRequests,
      ),
  );

  // A player asks to join a team, with an optional message (RALLY-38).
  app.post<TeamId & { Body: { message?: string } }>(
    "/:id/teams/:teamId/join-requests",
    { schema: { params: teamParams, body: joinRequestBody } },
    async (request, reply) =>
      reply
        .code(201)
        .send(
          await teams.askToJoin(
            request.firebaseUid,
            request.params.id,
            request.params.teamId,
            request.body.message,
          ),
        ),
  );

  // The captain accepts or declines a request (RALLY-38).
  for (const answer of ["accept", "decline"] as Answer[])
    app.post<RequestId>(
      `/:id/teams/:teamId/join-requests/:requestId/${answer}`,
      { schema: { params: requestParams } },
      (request) =>
        teams.answer(
          request.firebaseUid,
          {
            tournamentId: request.params.id,
            teamId: request.params.teamId,
            requestId: request.params.requestId,
          },
          answer,
        ),
    );
};

// Teams in a tournament (docs/architecture/teams.md). Registered under
// /tournaments, next to the tournament routes.
export const teamRoutes: FastifyPluginAsync<{
  db: Database;
  verifyIdToken: VerifyIdToken;
  accounts: Accounts;
  tournaments: Tournaments;
}> = async (app, { db, verifyIdToken, accounts, tournaments }) => {
  const teams = createTeamService({
    teams: createTeamRepository(db),
    joinRequests: createJoinRequestRepository(db),
    accounts,
    tournaments,
  });

  // Any logged-in account may sign up a team, the tournament's organizer included.
  app.addHook("preHandler", requireUser(verifyIdToken));

  // Creates a team in a division, with the caller as captain (RALLY-36).
  app.post<{ Params: { id: string }; Body: SignUpInput }>(
    "/:id/teams",
    { schema: { params: tournamentParams, body: signUpBody } },
    async (request, reply) =>
      reply
        .code(201)
        .send(await teams.signUp(request.firebaseUid, request.params.id, request.body)),
  );

  registerTeamPageRoutes(app, teams);
};
