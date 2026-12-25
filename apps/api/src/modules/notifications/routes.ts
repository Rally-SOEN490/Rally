// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import type { FastifyPluginAsync } from "fastify";
import { requireUser, type VerifyIdToken } from "../../auth.ts";
import type { Database } from "../../db.ts";
import { uuid } from "../../request-schemas.ts";
import { createNotificationRepository } from "./repository.ts";
import { createNotificationService, pageSize, type Accounts } from "./service.ts";

const listSchema = {
  querystring: {
    type: "object",
    additionalProperties: false,
    properties: {
      cursor: { type: "string", minLength: 1, maxLength: 200, pattern: "^[A-Za-z0-9_-]+$" },
      limit: { type: "integer", minimum: 1, maximum: pageSize.max },
    },
  },
} as const;

const idSchema = {
  params: {
    type: "object",
    additionalProperties: false,
    required: ["id"],
    properties: { id: uuid },
  },
} as const;

type ListQuery = { Querystring: { cursor?: string; limit?: number } };
type IdParams = { Params: { id: string } };

// The logged-in person's own notifications, for the Notifications tab.
export const notificationRoutes: FastifyPluginAsync<{
  db: Database;
  verifyIdToken: VerifyIdToken;
  accounts: Accounts;
}> = async (app, { db, verifyIdToken, accounts }) => {
  const notifications = createNotificationService({
    notifications: createNotificationRepository(db),
    accounts,
  });

  app.addHook("preHandler", requireUser(verifyIdToken));

  app.get<ListQuery>("/", { schema: listSchema }, (request) =>
    notifications.list(request.firebaseUid, request.query),
  );

  app.get("/unread-count", (request) => notifications.unreadCount(request.firebaseUid));

  // These return the new unread count, for the tab's badge.
  app.post("/read-all", (request) => notifications.markAllRead(request.firebaseUid));

  app.post<IdParams>("/:id/read", { schema: idSchema }, (request) =>
    notifications.markRead(request.firebaseUid, request.params.id),
  );

  app.delete<IdParams>("/:id", { schema: idSchema }, (request) =>
    notifications.remove(request.firebaseUid, request.params.id),
  );
};
