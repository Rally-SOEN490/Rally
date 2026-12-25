# Notifications

How Rally saves notifications and serves them to the Notifications tab (RALLY-311 #478). Designed in the notifications study (#343). Status: proposed, for team review.

The tab itself is #145. Push is #147 (Android) and #479 (iPhone), settings are RALLY-126 (#148), and email is #146. All of them read what this module saves, so a notification is written once.

## Overview

```
Feature code, e.g. a captain accepts a join request
  └─ notify(transaction, { to, from }, "join-request-accepted", data)
       └─ notifications row, saved in the feature's own transaction
            ├─ GET /notifications ──► Notifications tab (#145)
            ├─ push outbox ──► Expo ──► phone (#147, #479, not built yet)
            └─ email outbox ──► Resend (#146, not built yet)
```

## Module

`apps/api/src/modules/notifications/` owns the `notifications` table. Nothing else reads or writes it.

| File            | What it holds                                                                                   |
| --------------- | ----------------------------------------------------------------------------------------------- |
| `catalog.ts`    | The one list of notification types: each type's settings category, text and the screen it opens |
| `notify.ts`     | `notify()`, the only way other modules save notifications                                       |
| `repository.ts` | The database reads and writes                                                                   |
| `service.ts`    | Listing, unread count, marking read and removing, for the logged-in person                      |
| `routes.ts`     | The `/notifications` endpoints                                                                  |

`app.ts` creates `notify` once and passes it to the modules that notify people: organizer applications, teams and tournaments. They import only its type, the same way organizer applications get `enqueueEmails`.

The notifications module needs one thing from the users module: `findAccount`, to turn the logged-in Firebase user into a Rally user id.

## Data

One row per person per notification:

| Column       | What it holds                                                                                                 |
| ------------ | ------------------------------------------------------------------------------------------------------------- |
| `user_id`    | Who it's for. Deleting the account deletes its notifications (`ON DELETE CASCADE`).                           |
| `type`       | One of the types in `catalog.ts`, such as `join-request-accepted`                                             |
| `data`       | What the type's text and link need: ids, names and counts. Never an email address, a birth date or a message. |
| `created_at` | When it was saved, to the millisecond                                                                         |
| `read_at`    | When the person first read it. Null while unread.                                                             |

The index on `(user_id, created_at DESC, id DESC)` serves the list, which is always one person's notifications, newest first.

## notify()

```ts
await notify(transaction, { to: [captainId], from: playerId }, "join-request-received", {
  tournamentId,
  tournamentName,
  teamId,
  teamName,
  playerName,
});
```

- **Inside the feature's transaction.** The notification is saved only if the action is. If the action fails after `notify()`, both roll back.
- **`to`** are Rally user ids. Repeated ids get one notification.
- **`from`** is whoever did the action, if they have an account. They are never notified about something they did themselves: an organizer signing up their own team gets nothing.
- **`data` is checked by TypeScript** against the type's entry in `NotificationData`.
- **No external call.** `notify()` only writes a row, so it is safe inside a transaction (`AGENTS.md`).

## Notification types

| Type                             | Who gets it                                   | When                              | Category             | Opens                              |
| -------------------------------- | --------------------------------------------- | --------------------------------- | -------------------- | ---------------------------------- |
| `organizer-application-approved` | The applicant                                 | A reviewer approves               | Always on            | Events tab                         |
| `organizer-application-declined` | The applicant                                 | A reviewer declines               | Always on            | Application status in Settings     |
| `join-request-received`          | The team's captain                            | A player asks to join             | Teams                | Team page, where the request waits |
| `join-request-accepted`          | The player who asked                          | The captain accepts               | Teams                | Team page                          |
| `join-request-declined`          | The player who asked                          | The captain declines              | Teams                | Tournament page                    |
| `removed-from-team`              | The removed player                            | The captain removes them          | Teams                | Team page                          |
| `teammate-left`                  | The captain (the new one if the captain left) | A player leaves the team          | Teams                | Team page                          |
| `team-marked-paid`               | The team's captain                            | The organizer marks the team paid | Registration         | Tournament page                    |
| `team-registered`                | The organizer                                 | A team signs up                   | Running a tournament | The tournament's registered teams  |

"Always on" means no settings switch turns it off (RALLY-126). The other 36 notifications in #343 are added with the features that trigger them.

The response sends `target`, such as `{ "screen": "team", "tournamentId": "…", "teamId": "…" }`, not a route. The app maps each screen to its own route, so a route can change without changing saved notifications.

## API

All endpoints need a logged-in account, and only ever read or change the caller's own notifications. Someone else's notification answers 404, the same as one that doesn't exist.

| Request                           | What it does                                                                                                                                                                                                                            |
| --------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /notifications`              | `?limit=` (1 to 50, default 20) and `?cursor=`. Returns `{ notifications, nextCursor, unreadCount }`, newest first. `nextCursor` is null on the last page. The page and `unreadCount` are read from one snapshot, so they always agree. |
| `GET /notifications/unread-count` | `{ unreadCount }`, for the badge on the tab                                                                                                                                                                                             |
| `POST /notifications/:id/read`    | Marks one read, keeping the first read time. Returns `{ unreadCount }`.                                                                                                                                                                 |
| `POST /notifications/read-all`    | Marks all of the caller's read. Returns `{ unreadCount }`.                                                                                                                                                                              |
| `DELETE /notifications/:id`       | Removes one from the caller's list for good (the archive button in #145). Returns `{ unreadCount }`.                                                                                                                                    |

Each notification in the list has `id`, `type`, `category` (null when always on), `title`, `body`, `target`, `createdAt` and `readAt`. The saved `data` stays on the server.

## Decisions and why

| Decision                                                              | Why                                                                                                                                                                                                                                 |
| --------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| One row per person, not one row per event with a list of recipients   | Each person reads and removes their own. Listing and counting stay one indexed query per person.                                                                                                                                    |
| The text is built when a notification is read, from `type` and `data` | A wording fix applies to old notifications too, and French can be added later without changing saved rows. Push will build the same text on the server, which is why the text is in the API and not in the app's translation files. |
| `type` is text checked by TypeScript, not a database enum             | Adding a type is one entry in `catalog.ts`, with no migration. Reads only return types still in the catalog, so a removed type can't break the tab, and the list and the unread count always agree.                                 |
| Names are saved in `data` when the notification is made               | "Maya wants to join your team" needs no lookup in another module on every read. The text keeps the name as it was then, like an email.                                                                                              |
| `created_at` is kept to the millisecond                               | The page cursor holds the last notification's time and id. JavaScript dates have milliseconds, so a microsecond time in PostgreSQL wouldn't match it and a page could skip notifications.                                           |
| Pages use a cursor (time and id), not an offset                       | A notification arriving while someone scrolls doesn't shift the next page, and removing one doesn't break it.                                                                                                                       |
| The archive button deletes the row                                    | The tab has no archive view to bring it back, and #145's criteria ask for a deletion confirmation. Keeping removed rows would store data the person asked to remove.                                                                |
| A join request notification leaves out the player's message           | The message can hold private details, and push text shows on a locked phone.                                                                                                                                                        |

## Adding a notification

1. Add its data to `NotificationData` and its entry to `notificationCatalog` in `catalog.ts`: category (or `null` for always on), title, body and target.
2. Call `notify()` in the transaction of the code that does the action, with `from` set to whoever did it.
3. Add a test that the action notifies the right people, and nobody when it fails.

If a new screen is needed, add it to `NotificationTarget` and to the app's mapping (#145).

## What comes next

- **Push (#147, #479):** a device token table, and a push outbox filled from new notifications, sent the way the email outbox is.
- **Settings (RALLY-126 #148):** per-category switches. Push checks them; the tab always gets every notification.
- **Email (#146):** an email outbox entry for the types that send email.
- **Live updates (#188):** until then the tab refreshes when it opens, when the app returns to the foreground, and on pull to refresh.

## Open points

- **Names of deleted accounts:** a deleted player's display name stays in other people's notifications about them, such as "Maya wants to join your team". Resolving names when read, or removing those notifications when an account is deleted, would avoid this. To decide with the privacy work (#176).
- **How long notifications are kept:** nothing removes old ones yet. A cleanup of read notifications older than some months could be added.
- **French:** the app has no French text yet. The catalog would need a French version of each text and the person's `language` setting.
- **Declined join request:** it opens the tournament page until browsing teams that are recruiting (#295) exists.
