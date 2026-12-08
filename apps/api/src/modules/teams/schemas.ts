// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import { singleLine, uuid } from "../../request-schemas.ts";
import { joinMessageMaxLength } from "./join-requests.ts";
import { teamNameMaxLength } from "./rules.ts";

// Request schemas for the team routes. Fastify checks requests against them
// before the service runs.

export const tournamentParams = {
  type: "object",
  required: ["id"],
  properties: { id: uuid },
} as const;

const signUpProperties = { divisionId: uuid, name: singleLine(teamNameMaxLength) } as const;

// Only these fields: listing them in propertyNames makes an unknown field an
// error, where additionalProperties alone would quietly drop it.
export const signUpBody = {
  type: "object",
  additionalProperties: false,
  propertyNames: { enum: Object.keys(signUpProperties) },
  required: Object.keys(signUpProperties),
  properties: signUpProperties,
} as const;

export const teamParams = {
  type: "object",
  required: ["id", "teamId"],
  properties: { id: uuid, teamId: uuid },
} as const;

export const playerParams = {
  type: "object",
  required: ["id", "teamId", "playerId"],
  properties: { id: uuid, teamId: uuid, playerId: uuid },
} as const;

export const requestParams = {
  type: "object",
  required: ["id", "teamId", "requestId"],
  properties: { id: uuid, teamId: uuid, requestId: uuid },
} as const;

// PATCH /tournaments/:id/teams/:teamId: the captain's "Open to join requests" switch.
export const teamChangeBody = {
  type: "object",
  additionalProperties: false,
  propertyNames: { enum: ["openToJoinRequests"] },
  required: ["openToJoinRequests"],
  properties: { openToJoinRequests: { type: "boolean" } },
} as const;

// POST …/join-requests: an optional one-line message for the captain. Blank is
// allowed and means no message; the service removes spaces around it.
export const joinRequestBody = {
  type: "object",
  additionalProperties: false,
  propertyNames: { enum: ["message"] },
  properties: {
    message: { type: "string", maxLength: joinMessageMaxLength, pattern: "^\\P{Cc}*$" },
  },
} as const;
