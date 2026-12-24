// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import type { Database } from "../../db.ts";
import type { Prisma } from "../../generated/prisma/client.ts";

type Transaction = Prisma.TransactionClient;

// A page starts just after the notification with this time and id.
export type PageStart = { createdAt: Date; id: string };

const listed = { id: true, type: true, data: true, createdAt: true, readAt: true } as const;

// The only place that reads and writes the notifications table.
export const createNotificationRepository = (db: Database) => ({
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

  isTheirs: async (userId: string, id: string) =>
    !!(await db.notification.findFirst({ where: { id, userId }, select: { id: true } })),

  markRead: (userId: string, id: string, now: Date) =>
    db.notification.updateMany({ where: { id, userId, readAt: null }, data: { readAt: now } }),

  markAllRead: (userId: string, now: Date) =>
    db.notification.updateMany({ where: { userId, readAt: null }, data: { readAt: now } }),

  remove: (userId: string, id: string) => db.notification.deleteMany({ where: { id, userId } }),
});

export type NotificationRepository = ReturnType<typeof createNotificationRepository>;
