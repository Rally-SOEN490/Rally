// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import {
  describeNotification,
  notificationTypes,
  type NotificationCategory,
  type NotificationTarget,
  type NotificationType,
} from "./catalog.ts";
import type { NotificationRepository, PageStart } from "./repository.ts";

// What this module needs from the users module, passed in by app.ts.
export type Accounts = {
  findAccount: (firebaseUid: string) => Promise<{ id: string } | null>;
};

// The saved data stays on the server: the app gets the finished text.
export type NotificationResponse = {
  id: string;
  type: NotificationType;
  // Null when always on.
  category: NotificationCategory | null;
  title: string;
  body: string;
  target: NotificationTarget;
  createdAt: string;
  readAt: string | null;
};

export const pageSize = { default: 20, max: 50 } as const;

type Deps = { notifications: NotificationRepository; accounts: Accounts; now: () => Date };
type SavedNotification = Awaited<ReturnType<NotificationRepository["listPage"]>>["rows"][number];

// Errors whose message the app shows; app.ts sends them with this status code.
const httpError = (statusCode: number, message: string) =>
  Object.assign(new Error(message), { statusCode });

const notFound = () => httpError(404, "Notification not found.");

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// The last notification's time and id. The app sends it back unread.
const toCursor = ({ createdAt, id }: PageStart) =>
  Buffer.from(`${createdAt.getTime()}_${id}`).toString("base64url");

const fromCursor = (cursor: string): PageStart => {
  const [time = "", id = "", ...rest] = Buffer.from(cursor, "base64url").toString().split("_");
  if (rest.length > 0 || !/^\d{1,15}$/.test(time) || !uuidPattern.test(id))
    throw httpError(400, "Some of the details you sent aren't valid.");
  return { createdAt: new Date(Number(time)), id };
};

const toResponse = ({ id, type, data, createdAt, readAt }: SavedNotification) => {
  const described = describeNotification(type, data);
  if (!described) return [];
  const response: NotificationResponse = {
    id,
    ...described,
    createdAt: createdAt.toISOString(),
    readAt: readAt?.toISOString() ?? null,
  };
  return [response];
};

const findAccountId = async (deps: Deps, firebaseUid: string) => {
  const account = await deps.accounts.findAccount(firebaseUid);
  if (!account) throw httpError(404, "No Rally account found.");
  return account.id;
};

const unread = async (deps: Deps, userId: string) => ({
  unreadCount: await deps.notifications.countUnread(userId, notificationTypes),
});

const list = async (
  deps: Deps,
  firebaseUid: string,
  { cursor, limit = pageSize.default }: { cursor?: string; limit?: number },
) => {
  const userId = await findAccountId(deps, firebaseUid);
  const after = cursor ? fromCursor(cursor) : null;
  // One more than asked shows whether there is another page.
  const { rows, unreadCount } = await deps.notifications.listPage(userId, notificationTypes, {
    after,
    take: limit + 1,
  });
  const page = rows.slice(0, limit);
  return {
    notifications: page.flatMap(toResponse),
    nextCursor: rows.length > limit ? toCursor(page.at(-1)!) : null,
    unreadCount,
  };
};

// Someone else's notification answers 404, like a missing one, so ids can't be
// probed.
const markRead = async (deps: Deps, firebaseUid: string, id: string) => {
  const userId = await findAccountId(deps, firebaseUid);
  const changed = await deps.notifications.markRead(userId, id, deps.now());
  if (changed.count === 0 && !(await deps.notifications.isTheirs(userId, id))) throw notFound();
  return unread(deps, userId);
};

const markAllRead = async (deps: Deps, firebaseUid: string) => {
  const userId = await findAccountId(deps, firebaseUid);
  await deps.notifications.markAllRead(userId, deps.now());
  return unread(deps, userId);
};

const remove = async (deps: Deps, firebaseUid: string, id: string) => {
  const userId = await findAccountId(deps, firebaseUid);
  const removed = await deps.notifications.remove(userId, id);
  if (removed.count === 0) throw notFound();
  return unread(deps, userId);
};

export const createNotificationService = (
  dependencies: Omit<Deps, "now"> & { now?: () => Date },
) => {
  const deps: Deps = { ...dependencies, now: dependencies.now ?? (() => new Date()) };
  return {
    list: (firebaseUid: string, page: { cursor?: string; limit?: number }) =>
      list(deps, firebaseUid, page),
    unreadCount: async (firebaseUid: string) =>
      unread(deps, await findAccountId(deps, firebaseUid)),
    markRead: (firebaseUid: string, id: string) => markRead(deps, firebaseUid, id),
    markAllRead: (firebaseUid: string) => markAllRead(deps, firebaseUid),
    remove: (firebaseUid: string, id: string) => remove(deps, firebaseUid, id),
  };
};
