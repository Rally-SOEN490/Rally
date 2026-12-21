// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import { uuid } from "../../request-schemas.ts";
import { localDateTimePattern } from "../tournaments/montreal-time.ts";
import { SCHEDULE_LIMITS } from "./days.ts";

// Request schemas for the schedule routes. Fastify checks requests against
// them before the service runs; the service checks the days make sense.

// Only these fields: an unknown field is an error instead of being dropped.
const exactly = (properties: Record<string, unknown>) => ({
  type: "object",
  propertyNames: { enum: Object.keys(properties) },
  required: Object.keys(properties),
  properties,
});

const montrealTime = { type: "string", pattern: localDateTimePattern };

export const scheduleParams = exactly({ id: uuid });

export const generateBody = exactly({
  teamReferees: { type: "boolean" },
  // Written as a list of types, so 0 isn't turned into null.
  maxMatchesPerDay: {
    type: ["integer", "null"],
    minimum: SCHEDULE_LIMITS.maxMatchesPerDay.min,
    maximum: SCHEDULE_LIMITS.maxMatchesPerDay.max,
  },
  days: {
    type: "array",
    maxItems: SCHEDULE_LIMITS.maxDays,
    items: exactly({ startsAt: montrealTime, endsAt: montrealTime }),
  },
});

const matchKey = { type: "string", minLength: 1, maxLength: 200 };

// One change to the draft (RALLY-216, RALLY-306). With preview, nothing is saved: the
// answer says which problems the change would bring.
export const changeBody = exactly({
  preview: { type: "boolean" },
  change: {
    oneOf: [
      exactly({
        kind: { const: "MOVE" },
        matchKey,
        court: { type: "integer", minimum: 1, maximum: 100 },
        startsAt: montrealTime,
      }),
      exactly({ kind: { const: "SWAP" }, matchKey, otherKey: matchKey }),
      exactly({ kind: { const: "REMOVE" }, matchKey }),
      exactly({ kind: { const: "LOCK" }, matchKey, locked: { type: "boolean" } }),
    ],
  },
});

export const publishBody = exactly({ acknowledgeWarnings: { type: "boolean" } });
