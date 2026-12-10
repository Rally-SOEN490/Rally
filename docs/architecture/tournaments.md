# Tournaments

How organizers create, set up and publish a tournament (RALLY-48 #70, RALLY-49 #71, RALLY-68 #90, RALLY-51 #73), how players find it in Search (RALLY-226 #302), its page (RALLY-225 #301, RALLY-209 #285), and where its organizer sets up each division's games (RALLY-281 #412): its pools (RALLY-79 #101) and playoffs (RALLY-81 #103). Status: proposed, for team review.

## Model

A **tournament** contains **divisions**. A division is one competition within it, such as "6v6 Co-ed B".

| Tournament field           | Notes                                                                                                                           |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Name                       | Required, even for a draft. Up to 100 characters.                                                                               |
| Location                   | Free text, up to 200 characters. A list of Montreal areas comes with #192.                                                      |
| Courts                     | 1 to 50.                                                                                                                        |
| Starts, ends               | Date and time, in Montreal time.                                                                                                |
| Registration opens, closes | Date and time, in Montreal time.                                                                                                |
| Description                | Plain text, up to 5,000 characters, kept exactly as typed: line breaks, indentation and emojis. Bold, lists and links are #286. |
| Status                     | `DRAFT` or `PUBLISHED`.                                                                                                         |

| Division field | Notes                                                                                                       |
| -------------- | ----------------------------------------------------------------------------------------------------------- |
| Name           | Suggested from the format, type and levels ("6v6 Co-ed B / B+") and editable. Unique within the tournament. |
| Format         | 2v2, 3v3, 4v4, 6v6 or 9v9.                                                                                  |
| Type           | Co-ed, men or women.                                                                                        |
| Levels         | One or more of C-, C, C+, B, B+, A, Open, Elite. A division can span levels, like "B / B+".                 |
| Max teams      | 2 to 64.                                                                                                    |
| Price          | Per team, stored in cents. For display only: players pay the organizer outside Rally.                       |

Formats, types and levels are PostgreSQL enums, so adding one is a migration (#71). Check constraints keep courts, max teams and price in range, require at least one level and no blank ones, and require a published tournament to have every field filled in.

## Time zone

Rally is for Montreal, so all tournament times are Montreal times: 9:00 means 9:00 in Montreal, whatever the viewer's phone says.

- The API reads and writes times as `"YYYY-MM-DDTHH:mm"` in Montreal. The database stores the exact moment (`timestamptz`).
- The server converts them (`modules/tournaments/montreal-time.ts`), handling daylight saving time. It rejects a time skipped when clocks spring forward (2:30 on the second Sunday of March), and takes the first of the two 1:30s when clocks fall back.
- The app never converts these times; it only displays them.

## Drafts and publishing

1. **Setup** (step 1 of 2): name, location, courts, the four dates and the description. "Save draft" needs only a name. Dates that are filled in must be in order: the end after the start, registration opening before it closes, and registration opening and closing before or at the moment the tournament starts.
2. **Divisions** (step 2 of 2): add, edit and remove divisions. Each is saved on its own.
3. **Create tournament** publishes. It needs every setup field, valid dates, a start in the future, and at least one division. Only drafts can be changed for now; editing a published tournament is #80.

Once published, a tournament shows in Search until it ends (see [Search](#search)). Teams can sign up between the registration dates (see [teams](teams.md)).

## Search

Players find published tournaments in Search (#302).

- **Which:** published tournaments that haven't ended yet, including ones in progress. Drafts and ended tournaments are left out. Cancelling is #81; a cancelled tournament will need leaving out too.
- **What is sent:** name, location, the four dates (Montreal time), the organizer's display name, and each division's format, type, levels, max teams, price and registered teams. The organizer's account, the status, courts and description are not sent.
- **The card** combines the divisions: a tag for each format and type ("6v6 Co-ed"), the levels ("C / B+"), the price ("$240 per team", or "From $40 per team" when divisions differ, or "Free"), and the spots left across all divisions.
- **Filters:** date, format, type, level, price and spots. Format, type, level, price and spots describe a division, so one division has to match all of them: "6v6" and "Under $50" don't match a tournament whose 6v6 costs $240 and whose $40 division is a 2v2. The date filter compares the Montreal start date as written. Text search matches the name, location and organizer.
- **Refreshing:** the tabs keep Search loaded, so it reloads tournaments each time it comes back into view (`useFocusEffect`), like the Organizer section. A tournament published from Events then shows when the player returns. The results already on screen stay while the new ones load.
- **Opening a tournament:** the whole card is one button that opens the tournament's page, even when it is full. "Register" is only its label.

## Tournament page

One page at `/tournaments/:id` for everyone (#301), with extra parts for the tournament's organizer (#285). It follows the "Tournament · Player sign-up" mock-ups agreed with François on Nov 2.

- **Who sees it:** any logged-in account sees a published tournament, including one that has ended. A draft is only visible to its organizer; anyone else, admins included, gets "not found", so nobody learns that it exists.
- **What is sent:** the same fields as Search, plus the description. The organizer also gets what they set up (status, courts, publishing date). `isOrganizer` says which view it is.
- **Sign-ups:** the API sends `signUps`: `NOT_OPEN`, `OPEN` or `CLOSED`, worked out from the registration dates and the server's clock. The app never compares Montreal times with the phone's clock.
- **Layout:** the name and organizer; an info card with the date and hours, the location, when sign-ups open or close (and the other date), and, for a tournament with one division, that division and its price; the description exactly as typed; then the teams count (one division) or the Divisions list (several), where full divisions are greyed out.
- **The bar at the bottom:** "N spots left" and **Sign up** while sign-ups are open and a division has room. Sign up offers **Create a team** or **Join a team**. Someone already on a team can open it with **View my team**. Otherwise the bar shows "Sign-ups open Oct 20", "Sign-ups closed Nov 12" or "Full". See [teams](teams.md) for team signup and join requests.
- **The organizer's extras:** each division's "10 / 15 teams" and the total, **Registered teams** to open the team list (RALLY-53), **Continue setup** on a draft, and **Game set up** once the tournament has a division (see [Game set up](#game-set-up)). On a published tournament they get the same Sign up as everyone, since organizers may play in their own tournament.
- **Not yet:** links from division rows, Share link, the "…" menu (editing #80, cancelling #81) and the Map button.
- **Setup screens** load through the same route, and refuse a tournament whose `isOrganizer` is false.

## Game set up

Where the organizer sets up each division's games (RALLY-281 #412): its pools and team assignment (RALLY-79 #101) and its playoff (RALLY-81 #103). It follows the Rally design canvas (section 27, "Game set up"), the clickable prototype and the requirements written on Dec 2. The Schedule tab still says it's coming soon.

- **The way in:** the **Game set up** button on the tournament's page, under the teams. Only the organizer sees it, and only once the tournament has a division.
- **Picking a division** (`/tournaments/:id/game-setup`): each division with its "12 / 12 teams" and chips for its Pools, Playoffs and Schedule. A chip gets a check once that part is done: Pools once pools are saved and every current team is assigned, Playoffs once the playoff is saved and the division still has at least as many teams as its teams to playoffs. A tournament with one division skips this list.
- **A division's Game set up** (`/tournaments/:id/game-setup/:divisionId`, `?tab=playoffs` to open on Playoffs): the tournament's name, the Pools / Playoffs / Schedule toggle, then the division's name. Each tab keeps an unsaved draft in the screen, so switching tabs keeps it, and leaving with unsaved changes asks first.
- **Drafts and published tournaments alike.** Organizers set up games after sign-ups close, so these screens work on both. A draft has no teams, so its tabs say they need at least 2 registered teams.

### Pools (RALLY-79)

- A division has one or more **pools**. Each has a name (1 to 30 characters, unique in the division ignoring case), a number of teams (2 or more, up to the division's registered teams), a position (Pool A, B, C…) and a **match format**. Pools can differ in size.
- The **pool format** is Normal or Cross-pool. It is stored on the division: every pool shares it, so changing one pool's format asks, then changes them all. Cross-pool needs 2 or more pools. How cross-pool teams meet is still a spike: only the choice is stored.
- With nothing saved, the tab starts from one "Pool A" holding every team. **Add pool** takes the next letter, copies the first pool's match format and takes the teams not yet placed. Deleting a pool reletters default names ("Pool C" becomes "Pool B") and keeps custom ones.
- Pools can be **saved** before their sizes add up to the teams; a hint says how many spots to add or remove. **Assign teams** needs them to add up, and saves unsaved pools first.
- **The assignment** puts every registered team in exactly one pool, each pool with exactly its size. A team's **seed** is its position in its pool (1 is the top seed). Assign teams starts from the saved assignment when it is complete, or a **snake distribution** of the teams in sign-up order (A→Z, then Z→A, skipping full pools). Teams move by dragging their handle (in one pool: move; to another pool: swap, so sizes never change), or with the screen reader's "Move up", "Move down" and "Swap into Pool B" actions, or the arrow keys on the web.
- **When the assignment is cleared:** saving pools that change how many pools there are, which pools, or any pool's size deletes the assignment in the same transaction. The app asks first ("Change the pools?"). Renaming a pool or changing a format keeps it. A team that signs up or is deleted later makes the saved assignment incomplete; Assign teams then starts a new draft and says so.

### Playoffs (RALLY-81)

- One **playoff** per division, single elimination: a name (1 to 40 characters, "Gold bracket" by default), how many teams qualify (2, 4, 8 or 16, no more than the registered teams) and a third place game (only with 4 or more). Until it is saved, the default is the largest of 8, 4 and 2 the division can fill, with a third place game when that is 4 or more.
- **Rounds:** 16 teams play a Round of 16, Quarterfinals, Semifinals and Finals; 8 start at the Quarterfinals, 4 at the Semifinals, 2 play only the Final. The third place game is played in the Finals round, with the Finals' match format.
- Each round kind has its own **match format**, saved straight from its Edit format screen, even before the playoff is saved. All four are kept, so 8 → 16 → 8 teams keeps them.
- **The bracket** is a preview, not stored: seeds come from the pools' ranks, rank by rank across pools (A1, B1, A2, B2…), in standard seeding order (1v8, 4v5, 2v7, 3v6), then "W QF1", "L SF1". With 3 or more pools, two teams from the same pool can meet in the first round (open question 3).

### Match format

The same fields for a pool and a playoff round. Ranges are checked by the API, the database and the app's steppers.

| Field                   | Range                             | Pools | Playoff rounds   |
| ----------------------- | --------------------------------- | ----- | ---------------- |
| Sets per match          | 1 to 5                            | 2     | 3                |
| Points to win           | 10 to 30                          | 25    | 25               |
| Point cap               | Points to win + 1 to 40, or none  | 27    | 27 (Final: none) |
| Timeouts per team       | 0 to 3                            | 1     | 1                |
| Timeout length          | 15 to 120 seconds, in steps of 15 | 30 s  | 30 s             |
| Changeover between sets | 0 to 10 minutes                   | 3 min | 3 min            |

When points to win reaches the cap, the cap moves to points to win + 2. The estimated time per set is not stored: it is 0.8 minutes per point to win, rounded.

### Shared rules

The rules above are pure code in `apps/shared/game-setup.ts`, imported by the API (to validate) and the app (defaults, the hint, the bracket preview): match format limits and defaults, pool and playoff validation, the snake distribution, seed labels, bracket order and the bracket preview. They return problem codes; each side turns them into its own messages.

### Data

| Table                   | What it holds                                                                                                                                     |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `divisions.pool_format` | `NORMAL` or `CROSS_POOL`.                                                                                                                         |
| `pools`                 | Division, name, `name_key` (lower case, unique per division), `position` (unique per division), `team_count`, and the match format.               |
| `pool_teams`            | The assignment: pool, team, `seed`. The division is copied so the database checks the team and the pool are in it. A team is in one pool at most. |
| `playoffs`              | One per division: name, `team_count`, `third_place_game`. A row means the playoff is saved.                                                       |
| `playoff_round_formats` | One per division and round kind (`ROUND_OF_16`, `QUARTERFINAL`, `SEMIFINAL`, `FINAL`), with the match format. A missing row means the default.    |

Check constraints keep the match format ranges, a cap above the points, names trimmed and in length, team counts of 2 or more, positive seeds, a playoff of 2, 4, 8 or 16 teams, and no third place game with 2. Deleting a division or a team deletes its rows here. Pools saved in place are first moved out of the way (positions from 1000), so swapping two pools' names or positions never trips the unique indexes halfway.

### Module

`apps/api/src/modules/game-setup/` (routes, schemas, service, repository, rules), registered under `/tournaments`. It gets the tournament's organizer and divisions, and locks it, through `tournaments/game-setup-lookup.ts`, and a division's teams through `teams/lookup.ts` (`createDivisionTeamLookup`). The tournaments module gets each division's progress for the picker from `game-setup/lookup.ts`. Errors keep the usual `{ message }` shape: a pool's problem names the pool ("Pool B: Another pool in this division already has that name."). The app shows its own checks under each field.

## Permissions

- `GET /tournaments` (Search) and `GET /tournaments/:id` (a tournament's page) only need a logged-in account: any player may see published tournaments. The service decides who sees a draft.
- Every other tournament route needs the `tournament:create` permission (organizer or admin). That includes every Game set up route. See [roles and permissions](roles-and-permissions.md). In `routes.ts` these routes sit in their own Fastify scope, so the permission hook only applies to them.
- Only the organizer who created a tournament can change it. Another organizer gets "not found", so nobody learns that a draft exists. Game set up follows the same rule, for drafts and published tournaments: another organizer, or an admin who isn't the organizer, gets 404; a player gets 403.
- Only the organizer's page response includes each division's `setup: { pools, playoffs }` progress.
- A demoted organizer loses access to their drafts, because the permission is checked on every request. On a tournament's page they count as a player: their drafts answer "not found" and their published tournaments show the player's view.

## Simultaneous changes

Every change to a draft, and every Game set up save, runs in a transaction that first locks the tournament row (`SELECT … FOR UPDATE`). Team sign-ups take the same lock, so a team can't sign up between an assignment's checks and its save, and a pool save and an assignment save never interleave. A publish and a division removal can't interleave, so a tournament is never published without a division. Publishing is a conditional update (`WHERE status = 'DRAFT'`), so two publishes at once publish once.

## API

| Request                                         | What it does                                                                                                |
| ----------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `GET /tournaments`                              | Published tournaments that haven't ended, soonest first, for Search. Any logged-in account.                 |
| `POST /tournaments`                             | Creates a draft. Only `name` is required.                                                                   |
| `GET /tournaments/mine`                         | The caller's tournaments, soonest first, undated last.                                                      |
| `GET /tournaments/:id`                          | A tournament's page: any published one, or the caller's own draft. See [Tournament page](#tournament-page). |
| `PATCH /tournaments/:id`                        | Changes setup fields of a draft. `null` clears a field.                                                     |
| `POST /tournaments/:id/divisions`               | Adds a division to a draft.                                                                                 |
| `PATCH /tournaments/:id/divisions/:divisionId`  | Changes a division of a draft.                                                                              |
| `DELETE /tournaments/:id/divisions/:divisionId` | Removes a division from a draft.                                                                            |
| `DELETE /tournaments/:id`                       | Deletes a draft and its divisions. A published tournament can't be deleted; cancelling it is #81.           |
| `POST /tournaments/:id/publish`                 | Publishes a complete draft. Returns 400 listing what's missing.                                             |
| `GET …/divisions/:divisionId/game-setup`        | A division's teams, pools, assignment and playoff, with defaults for what isn't saved.                      |
| `PUT …/game-setup/pools`                        | Replaces the pool format and pools. Clears the assignment when pools or sizes change.                       |
| `PUT …/game-setup/pools/assignment`             | Replaces the teams' pools and seeds. Every team, each pool exactly full.                                    |
| `PUT …/game-setup/playoffs`                     | Creates or replaces the playoff's name, team count and third place game.                                    |
| `PUT …/game-setup/playoffs/rounds/:round`       | Creates or replaces one round's match format (`round-of-16`, `quarterfinal`, `semifinal`, `final`).         |

Game set up's PUT routes answer with the same body as its GET. The API allows PUT from browsers (CORS) for them.

Responses include `registeredTeams`: the teams signed up, counted from the teams module. Signing up a team is `POST /tournaments/:id/teams`, in the [teams](teams.md) module.

## App

- **Events tab:** organizers and admins see the Organizer section: the Create tournament button, and their tournaments with a date tile, location and formats, "0 / N teams", and a Draft or Published badge. A draft reopens its setup; a published tournament opens its page. Players still see "Coming soon" until #91.
- **Leaving a step:** going back doesn't save. If the setup step has unsaved changes, or a division is still open in the editor, a pop-up asks before the screen closes, whichever way it is closed: the on-screen back arrow, Android's back button, or the iOS swipe back (the native stack blocks the swipe while the question is pending). This uses React Navigation's `usePreventRemove`. On the web, the browser's own back button and closing the tab are not covered. "Save draft" and "Create tournament" save first, so they leave without asking.
- **Deleting a draft:** a draft row on the Events page has a delete button, which asks before deleting the draft and its divisions.
- **Date and time fields:** the browser's own date and time inputs on the web, and `@react-native-community/datetimepicker` on phones. That native module requires rebuilding the development build once.

## Open points

- Deleting an organizer's account deletes their tournaments, and with them every team signed up. Now that teams can sign up (#58), this needs a decision: keep it, refuse to delete an account that organizes a published tournament, or keep the tournament without its organizer.
- Editing (#80) and cancelling (#81) are separate issues.
- Game set up's open questions (Dec 2 requirements): a "deciding set to 15" field for playoff rounds; how cross-pool teams meet (spike); whether first-round matches between teams of the same pool are acceptable with 3 or more pools; whether a pool save should keep the teams that still fit instead of clearing the assignment; and locking the set-up once the schedule exists or games start.
- Search loads every published tournament that hasn't ended and filters them on the phone. That is fine for Release 1's numbers; past a few hundred, filtering and paging should move to the API (RALLY-232, #319).
