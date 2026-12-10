# Player profiles

How a player opens another player's profile (`players/[id]`), to decide whether to invite them to their team or ask to join theirs. Status: proposed, for team review.

## What other players see

`GET /users/:id` returns another player's profile to any logged-in account. It lists each field on purpose (`toPlayerProfileResponse` in `users/service.ts`), so a field added to `users` later stays private until someone decides otherwise. A test checks the exact field list.

| Sent                                                    | Not sent                                            |
| ------------------------------------------------------- | --------------------------------------------------- |
| `id`, `displayName`, `profilePhotoUrl` (signed R2 link) | `role` (only `GET /users/me` sends it to its owner) |
| `thoughtText`, `lookingForTeam`, `interests`            | App settings, the Firebase ID, age confirmation     |
| `instagramUrl`, `facebookUrl`                           | The full badge list and `shownBadgeKeys`            |
| `shownBadges`: the ones they chose, or their top four   |                                                     |

- **Who can see it:** any logged-in account, like the player directory. No login answers 401, an unknown or deleted player 404, an ID that isn't a UUID 400. Signed out, the app sends you to log in; your own ID opens your editable profile.
- **Reading has no side effects:** opening someone's profile never changes their account.

## Decisions and open points

- **Stats** show as unknown ("—"). AGENTS.md says they derive from accepted results and an approved participation policy, and Rally has neither yet.
- **Usernames** for social links are read from the saved link (`https://instagram.com/<name>`), not from Meta's APIs. A Facebook `profile.php?id=…` link has none, so it shows just "Facebook".
- **Search cards** also show clubs and other interests, and highlight every interest an applied filter matches. The RALLY-115 mock-up's Level filter isn't there: skill level was removed in `8c941a4`.
- **Privacy:** every logged-in account can see every profile. An earlier, unmerged RALLY-26 branch made profiles private until the owner opts in; the team should decide whether that's still wanted.
- **Returning after login:** a profile link opened while signed out lands on Home after logging in. Tournament links behave the same, so it belongs in its own story.
- **Not in this story:** the team banner and Results from the own-profile mock-ups, and inviting a player from their profile.
