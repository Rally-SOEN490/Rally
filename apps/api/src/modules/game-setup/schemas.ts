// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import { MATCH_FORMAT_LIMITS, POOL_FORMATS, ROUND_SLUGS } from "../../../../shared/game-setup.ts";
import { singleLine, uuid } from "../../request-schemas.ts";

// Request schemas for the Game set up routes. Fastify checks requests against
// them before the service runs; the service then applies the shared rules,
// which give clearer messages (a duplicate name, a cap below the points).

// Only these fields: listing them in propertyNames makes an unknown field an
// error instead of being dropped.
const exactly = <T extends Record<string, unknown>>(
  properties: T,
  required = Object.keys(properties),
) => ({
  type: "object",
  propertyNames: { enum: Object.keys(properties) },
  required,
  properties,
});

const integer = ({ min, max }: { min: number; max: number }) => ({
  type: "integer",
  minimum: min,
  maximum: max,
});

const limits = MATCH_FORMAT_LIMITS;

// Ranges only. Whether the cap is above points to win is the shared rule's job.
export const matchFormat = exactly({
  setsPerMatch: integer(limits.setsPerMatch),
  pointsToWin: integer(limits.pointsToWin),
  // Written as a list of types, not anyOf, so 0 isn't turned into null.
  pointCap: {
    type: ["integer", "null"],
    minimum: limits.pointsToWin.min + 1,
    maximum: limits.pointCap.max,
  },
  timeoutsPerTeam: integer(limits.timeoutsPerTeam),
  timeoutSeconds: { ...integer(limits.timeoutSeconds), multipleOf: limits.timeoutSeconds.step },
  changeoverMinutes: integer(limits.changeoverMinutes),
});

// A division can't have more teams than this (divisions' max teams), so it
// can't have more pools than half of it, or a pool bigger than it.
const MAX_TEAMS = 64;
const MAX_POOLS = MAX_TEAMS / 2;

export const setupParams = exactly({ id: uuid, divisionId: uuid });

export const roundParams = exactly({
  id: uuid,
  divisionId: uuid,
  round: { enum: Object.values(ROUND_SLUGS) },
});

// Names are checked again after trimming, by the shared rules.
export const poolsBody = exactly({
  format: { enum: [...POOL_FORMATS] },
  pools: {
    type: "array",
    minItems: 1,
    maxItems: MAX_POOLS,
    items: exactly(
      {
        id: uuid,
        name: singleLine(100),
        teamCount: integer({ min: 0, max: MAX_TEAMS }),
        matchFormat,
      },
      ["name", "teamCount", "matchFormat"],
    ),
  },
});

export const assignmentBody = exactly({
  pools: {
    type: "array",
    minItems: 1,
    maxItems: MAX_POOLS,
    items: exactly({
      poolId: uuid,
      teamIds: { type: "array", maxItems: MAX_TEAMS, items: uuid },
    }),
  },
});

export const playoffsBody = exactly({
  name: singleLine(100),
  teamCount: integer({ min: 0, max: MAX_TEAMS }),
  thirdPlaceGame: { type: "boolean" },
});
