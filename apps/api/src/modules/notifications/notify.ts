// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import type { Prisma } from "../../generated/prisma/client.ts";
import type { NotificationData, NotificationType } from "./catalog.ts";
import type { NotificationRepository } from "./repository.ts";

// Call it inside the transaction of the change, so the notification is saved
// only if the change is. `to` are user ids. `from` is whoever did the action:
// they are never notified about it.
export type Notify = <T extends NotificationType>(
  transaction: Prisma.TransactionClient,
  people: { to: string[]; from?: string },
  type: T,
  data: NotificationData[T],
) => Promise<void>;

export const createNotify =
  (notifications: NotificationRepository, now: () => Date = () => new Date()): Notify =>
  async (transaction, { to, from }, type, data) => {
    const recipients = [...new Set(to)].filter((userId) => userId !== from);
    await notifications.saveMany(
      recipients,
      { type, data: data as Prisma.InputJsonObject, createdAt: now() },
      transaction,
    );
  };
