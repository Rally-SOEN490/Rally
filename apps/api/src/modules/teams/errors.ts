// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

// Errors whose message the app shows; app.ts sends them with this status code.
export const httpError = (statusCode: number, message: string) =>
  Object.assign(new Error(message), { statusCode });
