# Teams

How a player creates a team and signs it up for a tournament (RALLY-36 #58). Status: proposed, for team review.

Then the organizer's list of registered teams (RALLY-53 #75), the team page (RALLY-46 #68) and asking to join a team (RALLY-38 #60), which build on it.

## Decisions

- **A team belongs to one tournament** (decision #180). It is created for that tournament and doesn't carry over to the next one, so a team's history never has to follow its players.
- **A team is in one division** of that tournament.
- **No player limit.** A team can have as many players as it wants. Only divisions have a limit: their maximum number of teams.
- **One team per player per tournament**, across all its divisions. A player can be on teams in different tournaments.
- **Anyone can sign up a team:** any logged-in Rally account, including the tournament's own organizer and admins.
- **Team names are unique in a tournament**, ignoring upper or lower case. Spaces around a name are removed and repeated spaces inside it become one, so "Spike Lee", " spike lee " and "SPIKE LEE" are the same name. The same name can be used in another tournament.
- **Unpaid at first.** Players pay the organizer outside Rally; marking a team as paid is RALLY-54 (#76).
- **Joining takes the captain's yes** (RALLY-38). A player asks to join a team, with an optional message; its captain accepts or declines. New teams take requests; the captain can turn that off ("Open to join requests"), and closed teams don't show in Join a team.
- **Requests follow sign-ups:** a player can ask only while sign-ups are open. The captain can still answer the requests sent in time after they close.
- **A captain who deletes their account hands the team on** to whoever joined it next. A team left with nobody is deleted.
- **Rosters lock when the tournament starts** (RALLY-41, RALLY-43). Until then a player can leave and a captain can remove players, even after sign-ups close; after, nobody can, so the players who played stay on the team.
- **A captain who leaves hands the team on** to whoever joined it next, like deleting their account.
- **The last player can't leave.** The team would keep its spot (and any payment) with nobody on it, so they withdraw the team instead (issue #78).

## Module

Teams are their own module, `apps/api/src/modules/teams/`, with the same files as the others (routes, service, repository) plus `rules.ts` for the name rules. Its routes are registered under `/tournaments`, next to the tournament routes.

The two modules talk through small interfaces that `app.ts` passes in, never through each other's repositories:

- The teams module gets `lockForSignUp` from the tournaments module (`tournaments/sign-up-lookup.ts`). It locks a published tournament and says whether sign-ups are open and which divisions it has.
- The tournaments module gets `countByDivision`, `findTeamOf` and `listByTournament` from the teams module (`teams/lookup.ts`), for the team counts, the viewer's own team and the list of registered teams.

Whether sign-ups are open (`signUpsAt`) lives in `tournaments/rules.ts`, so the page and the sign-up use the same rule and the same server clock.

## Data

| Table                | What it holds                                                                                                                                                                                                                                |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `teams`              | Tournament, division, name, `name_key` (the name in lower case), `paid_at` (null means unpaid).                                                                                                                                              |
| `team_members`       | Team, tournament, user, `is_captain`, when they joined. The tournament is copied from the team so the database can enforce one team per player per tournament. The creator is the captain.                                                   |
| `team_join_requests` | Team, tournament (copied from the team), player, optional `message` (1 to 140 characters), `status` (`PENDING`, `ACCEPTED`, `DECLINED`, `CANCELLED`), when it was sent and answered. Answered requests are kept, so a player sees a decline. |

`teams.open_to_join_requests` (on by default) is the captain's switch.

The database enforces the rules itself, so a bug or two requests at once can't break them:

- `teams (tournament_id, name_key)` is unique: one name per tournament.
- `team_members (tournament_id, user_id)` is unique: one team per player per tournament.
- A team points at its division with `(division_id, tournament_id)`, so its division must belong to its tournament.
- A member points at its team with `(team_id, tournament_id)`, so the copied tournament must match the team's.
- A check keeps a stored name 1 to 40 characters with no spaces around it.

Deleting a division or tournament deletes its teams; only drafts can be deleted, and drafts never have teams. Deleting a player's account removes them from their teams, in the same transaction: a captain's team goes to the player who joined it next, and a team left with no players is deleted, so it no longer takes a spot in its division or keeps its name. Their join requests are deleted with the account. The users module calls the teams module's `leaveAllTeams` for this (`teams/lookup.ts`, `teams/join-request-repository.ts`).

One waiting request per player per team is checked by the API under the tournament lock, not by a unique index: Prisma can't describe a partial index (`WHERE status = 'PENDING'`), so it would try to drop a hand-written one in the next migration.

## Signing up

`POST /tournaments/:id/teams` with `{ divisionId, name }` creates the team with the caller as captain and returns `{ id, name, divisionId, divisionName, isCaptain }`.

Each sign-up runs in one transaction that first locks the tournament row (`SELECT … FOR UPDATE`), the same lock as the organizer's changes. Sign-ups for one tournament therefore run one at a time, so the checks can't go stale before the team is saved: two captains can't both take a division's last spot. Then, in this order:

| Check                                      | Answer                                                         |
| ------------------------------------------ | -------------------------------------------------------------- |
| No Rally account                           | 404 "No Rally account found."                                  |
| The tournament doesn't exist or is a draft | 404 "Tournament not found." (nobody learns a draft exists)     |
| Sign-ups haven't opened, or have closed    | 409, saying which                                              |
| The division isn't in this tournament      | 404 "Division not found."                                      |
| The caller is already on a team here       | 409 "You're already on a team in this tournament."             |
| The division is full                       | 409 "This division is full."                                   |
| Another team here has the name             | 409 "Another team in this tournament already has that name. …" |
| A blank, multi-line or 41+ character name  | 400                                                            |

The unique indexes back these checks up; if one is ever hit, the answer is 409, not a server error.

## What the tournaments module sends

- Every `registeredTeams` (Search, the page, the organizer's Events list) now counts real teams, in one query per request.
- The page sends `myTeam`: the team the caller is on in that tournament, with its division name and whether they are its captain, or `null`.
- The page sends `myJoinRequests`: the caller's waiting and declined requests in that tournament, newest first, with the team's id and name. Empty once they are on a team.

## Registered teams (RALLY-53)

`GET /tournaments/:id/teams` returns the tournament's divisions in their usual order, each with its `maxTeams` and its teams in sign-up order. Each team has its id, name and players; the captain comes first, then the others by when they joined.

```json
{
  "tournamentName": "Verdun Winter Cup",
  "isOrganizer": true,
  "myTeamId": null,
  "pendingTeamIds": [],
  "divisions": [
    {
      "id": "…",
      "name": "6v6 Co-ed B / B+",
      "maxTeams": 15,
      "teams": [
        {
          "id": "…",
          "name": "Spike Lee",
          "paid": false,
          "openToJoinRequests": true,
          "players": [{ "id": "…", "displayName": "Léa", "isCaptain": true }]
        }
      ]
    }
  ]
}
```

- **Who sees it:** the same rule as the tournament page. Any logged-in account sees a published tournament's teams; a draft's only its organizer, and anyone else gets 404. Players need the list to pick a team to join (RALLY-38) and to open a team page (RALLY-46).
- **`paid` only for the organizer.** Players pay the organizer outside Rally, so whether a team has paid is between them. Everyone else gets the teams without `paid`. Until RALLY-54 (#76) lets the organizer change it, every team is unpaid.
- **Only public player fields:** the query reads each player's id and display name and nothing else, so settings, the Firebase id or anything added to `users` later can't leak by accident. A test checks the exact response.
- It lives in the tournaments module, next to the page, because it uses the page's visibility rule (`findVisible` in `tournaments/service.ts`). The teams module does the query (`listByTournament`).

`myTeamId` and `pendingTeamIds` (the teams the caller asked to join) and each team's `openToJoinRequests` are for Join a team (RALLY-38).

In the app, the organizer's **Registered teams** button on the tournament page opens `tournaments/[id]/teams`, following the Figma "Registered teams (10/15)" frame: the count, "Verdun Winter Cup · in order of registration", numbered team cards with their players as chips (the captain's tinted, with a shield), Paid or Unpaid, then a dashed numbered **Empty spot** for each open spot (10 of 15 teams shows 5). With several divisions, each gets a header with its own count. A card's header opens the team's page; a player's chip opens their profile ([player profiles](player-profiles.md)).

## Team page (RALLY-46)

`GET /tournaments/:id/teams/:teamId` returns the team's name, its tournament and division, whether sign-ups are open, `openToJoinRequests` and its players (captain first, then by when they joined; only id and display name). `viewer` says whether the caller captains it, is on it, is on any team in the tournament, their latest waiting or declined `request` to it, and `canAskToJoin`. Only the captain also gets `requests`: the waiting ones, oldest first, with each player and message.

Any logged-in account sees a team in a published tournament. Drafts have no teams, so a draft, an unknown team or a team from another tournament answers 404.

The app's `tournaments/[id]/teams/[teamId]` follows the Figma "T1 · Team page · captain" frame, in the app's light style: the tournament and division, the name, "3 players · You're the captain", and the roster with initials, "(you)" and a Captain tag. Each roster row, and each player in the captain's requests, opens that player's profile ([player profiles](player-profiles.md)). It opens from Registered teams, Join a team, the viewer's requests and the "You're on…" bar on the tournament page.

## Join requests (RALLY-38)

| Request                                                         | Who         | Does                                                                              |
| --------------------------------------------------------------- | ----------- | --------------------------------------------------------------------------------- |
| `PATCH /tournaments/:id/teams/:teamId` `{ openToJoinRequests }` | Its captain | Turns requests on or off, keeping the waiting ones. Answers with the team page.   |
| `POST …/teams/:teamId/join-requests` `{ message? }`             | Any player  | Sends a waiting request. A blank message is no message; 140 characters, one line. |
| `POST …/join-requests/:requestId/accept`                        | Its captain | Adds the player and cancels their other waiting requests in the tournament.       |
| `POST …/join-requests/:requestId/decline`                       | Its captain | Declines. The player can ask again.                                               |

Sending and answering lock the tournament like a sign-up, so the checks can't go stale: a double tap sends one request, and two captains can't both accept the same player. A sign-up (creating a team) cancels the player's waiting requests too.

| Sending is refused when                     | Answer                                             |
| ------------------------------------------- | -------------------------------------------------- |
| Sign-ups haven't opened, or have closed     | 409, saying which                                  |
| The team isn't in this published tournament | 404 "Team not found."                              |
| The player is on a team in this tournament  | 409 "You're already on a team in this tournament." |
| The team is closed                          | 409 "This team isn't taking join requests."        |
| They are already waiting for this team      | 409 "You already asked to join this team."         |

| Answering is refused when                      | Answer                                                               |
| ---------------------------------------------- | -------------------------------------------------------------------- |
| The caller isn't the team's captain            | 403 "Only the team's captain can answer join requests."              |
| The request isn't this team's                  | 404 "Join request not found."                                        |
| It was answered already                        | 409 "This request was already answered."                             |
| It was cancelled (the player is on a team now) | 409 "This request was cancelled: the player is on another team now." |

In the app, following the Figma frames:

- **Sign up** opens the **Sign up** sheet (S1): Create a team, or Join a team.
- **Join a team** (`tournaments/[id]/join`, J1): the open teams by division, with chips to filter by division, each with **Ask to join**, or **Requested** once asked; "7 other teams are invite only"; **None fit? Create a team** goes back to the tournament page with Create a team open (`?create=1`).
- **Ask to join** (J2): the team, its division and captain, an optional message, and the note that other requests are cancelled once a team accepts. A refusal shows the server's message and fetches the screen again.
- **The team page**: the captain's **Open to join requests** switch, then **Requests · 2** (hidden when there are none) with Decline (✕) and Accept; after either, the page is fetched again. Anyone else sees Ask to join, Requested, the decline, or why they can't ask.
- **The tournament page** shows **Your join requests** (waiting or declined, each opening the team) until the player is on a team, and the "You're on…" bar opens the team page.

**Differences from the mock-ups:** the team screens use the app's light style, like the tournament page, rather than the mock-ups' dark green header. "6 / 8 players" is "6 players": teams have no player limit. The team note ("Need a setter"), Invite players and notifications for requests (RALLY-121 #143) aren't part of these stories.

## Leaving and removing players (RALLY-43, RALLY-41)

| Request                                              | Who         | Does                                                                    |
| ---------------------------------------------------- | ----------- | ----------------------------------------------------------------------- |
| `POST /tournaments/:id/teams/:teamId/leave`          | Its players | Leaves the team. A captain hands it to the player who joined next. 204. |
| `DELETE /tournaments/:id/teams/:teamId/players/:pid` | Its captain | Removes another player. Answers with the updated team page.             |

Both lock the tournament like a sign-up, so they can't race a join request being accepted. Only the `team_members` row goes: the player's answered join requests stay, as a record, and a removed player can ask to join again while sign-ups are open. No table changed.

| Refused when                           | Answer                                                                                                           |
| -------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| The tournament has started             | 409 "This tournament has started, so its rosters are locked."                                                    |
| Leaving a team you aren't on           | 404 "You're not on this team."                                                                                   |
| Leaving as the only player             | 409 "You're the only player on this team, so you can't leave it. Withdraw the team from the tournament instead." |
| Removing, by anyone but the captain    | 403 "Only the team's captain can remove players."                                                                |
| The captain removing themselves        | 409 "You can't remove yourself. Leave the team instead."                                                         |
| Removing someone who isn't on the team | 404 "This player isn't on the team."                                                                             |

The team page sends `rostersLocked`. In the app, its players see **Leave team** at the bottom of the team page (the only player, and everyone once the roster locks, see why not instead), and the captain sees **Remove** beside each other player. Both ask first with the app's confirmation dialog; leaving goes back to the tournament page. Once sign-ups have closed, the dialogs warn that it's for good: the player can't sign up or join another team in that tournament again. The Figma has no screens for these, so they follow the team page and the dialogs used elsewhere in the app. The removed player and the captain are notified (see below).

## Notifications (RALLY-311)

The teams module saves these with `notify()`, in the same transaction as the change, so a refused or failed change notifies nobody. See [notifications](notifications.md).

| Change                          | Who is notified                                         |
| ------------------------------- | ------------------------------------------------------- |
| A team signs up                 | The tournament's organizer, unless they signed it up    |
| A player asks to join           | The team's captain, without the player's message        |
| The captain accepts or declines | The player who asked                                    |
| The captain removes a player    | The removed player                                      |
| A player leaves                 | The captain, who is the new captain if the captain left |

To build the text, `lockForSignUp` now also returns the tournament's name and organizer, and the teams module's `findAccount` returns the display name. When the organizer marks a team paid, the tournaments module notifies its captain through the teams lookup's `setPaidAt` and `findCaptains`.

## App

Following the Nov 2 "Player sign-up" mock-ups (C1, A2):

- **Sign up** on the tournament page opens the **Create a team** sheet: the divisions with their spots left (full ones greyed out and not selectable; the only division with room is picked already), the team name, and a note that the player will be captain and can be on only one team.
- **Continue** shows **Check your team**: the name, division and price, with "Pay $240 to the organizer outside Rally." for a paid division. **Create team and sign up** sends it.
- Once the server confirms, the sheet closes and the bottom bar says "You're captain of Spike Lee" over the division, in place of Sign up. It stays after sign-ups close. The page is then fetched again for the server's team counts, rather than adding one to counts that may be out of date; if that fails, the old counts stay.
- If the server refuses (name taken, division just filled…), its message shows above the button and nothing typed is lost; Back returns to the details. A refusal with 409 also fetches the page again, so a division that filled up meanwhile shows as full and can't be sent again. Only the latest refresh is applied.
- The organizer sees Sign up on their own published tournament too, above their extras.

**Differences from the mock-ups:** the live "Available in this tournament" name check isn't built; the server checks the name when the team is created. Hoang Vu asked for the review step on Nov 9. The Sign up sheet (S1) and Join a team came with RALLY-38 (see above).

## Open points

- **The organizer deleting their account** still deletes their tournaments, now with every team signed up in them. This needs a decision before Release 1 (see the note in `tournaments.md`).
- **The captain deleting their account** hands the team to the player who joined it next (RALLY-38). A team left with nobody is still deleted; once teams have results, deleting an empty team would erase match history, so this must change then (see the "Deleted player" note in `users/service.ts`).
- Name-only teammates (RALLY-62 #84) will need `team_members.user_id` to become optional.

