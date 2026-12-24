// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import type { Database } from "../../db.ts";
import type { Prisma } from "../../generated/prisma/client.ts";

type Transaction = Prisma.TransactionClient;

// Where a page starts: just after the notification with this time and id.
export type PageStart = { createdAt: Date; id: string };

const listed = { id: true, type: true, data: true, createdAt: true, readAt: true } as const;

// The only place that reads and writes the notifications table. Reads take the
// types still in the catalog, so the list and the unread count always agree.
export const createNotificationRepository = (db: Database) => ({
  // Saves one notification per person, inside the caller's transaction.
  saveMany: async (
    userIds: string[],
    notification: { type: string; data: Prisma.InputJsonObject; createdAt: Date },
    transaction: Transaction,
  ) => {
    if (userIds.length === 0) return;
    await transaction.notification.createMany({
      data: userIds.map((userId) => ({ userId, ...notification })),
    });
  },

  // Up to `take` of a person's notifications, newest first, after `after`.
  // Two saved in the same millisecond are ordered by id, so no page skips one.
  listPage: (
    userId: string,
    types: string[],
    { after, take }: { after: PageStart | null; take: number },
  ) =>
    db.notification.findMany({
      where: {
        userId,
        type: { in: types },
        ...(after && {
          OR: [
            { createdAt: { lt: after.createdAt } },
            { createdAt: after.createdAt, id: { lt: after.id } },
          ],
        }),
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take,
      select: listed,
    }),

  countUnread: (userId: string, types: string[]) =>
    db.notification.count({ where: { userId, type: { in: types }, readAt: null } }),

  // Whether this notification exists and is the person's.
  isTheirs: async (userId: string, id: string) =>
    !!(await db.notification.findFirst({ where: { id, userId }, select: { id: true } })),

  // Marks one of the person's notifications read, keeping the first read time.
  markRead: (userId: string, id: string, now: Date) =>
    db.notification.updateMany({ where: { id, userId, readAt: null }, data: { readAt: now } }),

  markAllRead: (userId: string, now: Date) =>
    db.notification.updateMany({ where: { userId, readAt: null }, data: { readAt: now } }),

  // Returns how many rows went: 0 means it isn't the person's, or is already gone.
  remove: (userId: string, id: string) => db.notification.deleteMany({ where: { id, userId } }),
});

export type NotificationRepository = ReturnType<typeof createNotificationRepository>;
