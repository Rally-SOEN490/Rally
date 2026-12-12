## AI-use acknowledgment

Copilot assisted with implementing the Maestro flow and runner, organizing the
test cases, and identifying feasible in-app coverage. The flow and API suite
should be run against the configured local services before merging.

# Player profile feature test plan

The player profile currently has API coverage for the implemented profile fields.
The Maestro cases below are the profile flows that can be exercised inside Rally
with a test account; they do not depend on opening Facebook, Instagram, or
another external service.

## End-to-end

- **Open the signed-in player's profile** — **E2E — implemented with Maestro**

  Sign in with the dedicated fixed Maestro account, open Profile, and verify
  that the signed-in player's display name, team status control, interests section,
  thought placeholder, social-link states, awards section, and results section
  are visible.

- **Edit profile basics and persist the changes** — **E2E — implemented with Maestro**

  Open Settings from Profile, change the display name, return to Profile, and
  verify the new name is shown. Reopen the profile to confirm the saved value is
  loaded from the server.

- **Set team-seeking status and interests** — **E2E — implemented with Maestro**

  Turn on “Looking for a team” and select a play format and position. Verify the
  profile badge and selected interests appear, then reload the profile and
  confirm both values remain selected.

- **Add, edit, and clear a profile thought** — **E2E — implemented with Maestro**

  Add a short thought from the profile, verify it is displayed, edit it, and
  clear it. Confirm the profile returns to the “Your thought” placeholder.

- **Set gender and social links without leaving Rally** — **E2E — implemented with Maestro**

  In Settings, choose a gender and save valid Instagram and Facebook profile
  URLs using test-only placeholder accounts. Return to Profile and verify the
  links show as connected. The test stops at Rally and does not open either
  external site.

- **View the complete badge collection and choose profile badges** — **E2E —
  implemented with Maestro**

  Open Awards from Profile, verify the player and locked award collections are
  visible, select up to four player awards, return to Profile, and verify the
  selected awards are shown.

## Manual test

- **Link Facebook and Instagram**
  Linking those two accouts require some more steps that could be easier to test
  by hand rather than automated it. For instance, we would need to create and
  verify a new Rally acocunt for both platforms and link it to the app. Since we
  don't know if Facebook or Instagram plans on changing their UI, manually
  testing this feature will prevent the smallest changes from Meta to break our
  test.

  File: `apps\api\test\manual_tests\link-facebook-instagram-manual-test.md`

## API integration

- **Read and update the signed-in player's profile**

  Covers display-name updates, team-seeking status, social links, interests,
  profile thoughts, and shown badge keys. It also confirms that updates affect
  only the authenticated player's account.

  File: `apps/api/test/users.test.ts`

- **Validate profile fields and reject unsafe values**

  Rejects blank or oversized names, unsupported interests, duplicate interests,
  malformed Instagram and Facebook URLs, and invalid shown-badge selections.
  Valid values are persisted and can be read on a later profile request.

  File: `apps/api/test/users.test.ts`

- **Read and update self-declared gender**

  Reads the initial unset value, saves male or female, allows clearing the
  value, rejects unsupported values, and confirms the value is scoped to the
  signed-in player.

  File: `apps/api/test/users.test.ts`

- **Return directory-safe player profiles**

  Confirms that the player directory returns other players without private
  account settings or Firebase identifiers, while exposing the fields needed
  for directory cards.

  File: `apps/api/test/users.test.ts`

- **Open another player's profile**

  Returns the public profile fields only (no settings, role, Firebase ID or
  full badge list), the awards the player chose or their top four, and a signed
  photo link. Opening it doesn't change the player's account. Covers 404 for
  unknown and deleted players, 400 for a malformed ID, and 401 without a valid
  login.

  File: `apps/api/test/player-profile.test.ts`

- **Read, select, and restore profile badges**

  Confirms default badge creation, tier and progress data, shown badge
  persistence, and idempotent restoration of missing default badges.

  Files: `apps/api/test/users.test.ts` and `apps/api/test/badges.test.ts`

## App component tests

- **Another player's profile page**

  Shows the message, photo or placeholder, team status, connected social
  links with usernames (none for a Facebook profile.php link), unknown stats, chosen awards with details, and interests
  three at a time with "+N more", with nothing editable. Covers a player who
  filled in only their name, loading, a missing player (no retry), retry after
  a failure, and Back to Search from a link.

  File: `apps/app/tests/components/playerProfile.test.tsx`

- **Names link to the profile; your own name opens the editable one**

  Search cards (name and View profile), team-page rosters, the captain's join
  requests and Registered teams chips open the player's profile. Your own name
  opens the You tab, and so does typing your own profile's address. Someone
  signed out is sent to log in, and someone unverified to verify their email.

  Files: `apps/app/tests/app/search.test.tsx`,
  `apps/app/tests/components/playerCard.test.tsx`,
  `apps/app/tests/components/teamPage.test.tsx`,
  `apps/app/tests/components/registeredTeams.test.tsx`,
  `apps/app/tests/app/routing.test.tsx` and
  `apps/app/tests/lib/player-profile.test.ts`

- **Search cards show every interest and highlight filter matches**

  Clubs and other interests appear on the card and count towards "+N more".
  With filters applied, every matching chip (formats by surface or team size,
  positions, Co-ed for Mixed) is highlighted and moves to the front; without
  filters, none is.

  Files: `apps/app/tests/components/playerCard.test.tsx`,
  `apps/app/tests/app/player-filtering.test.tsx` and
  `apps/app/tests/lib/player-filters.test.ts`

## Not included yet

- Opening Facebook or Instagram and verifying information there requires an
  external app, account, and network state, so it is outside the deterministic
  Maestro plan.
- Profile-photo selection is not included because it depends on device gallery
  state and is already covered by API tests in
  `apps/api/test/profile-photo.test.ts`.
- An end-to-end (Maestro) flow for opening another player's profile is not
  written yet. It needs a second seeded account for the fixed Maestro user to
  find in Search.
- Upcoming tournament teams and confirmed tournament results are not included
  until those user-facing flows and testable backing data are available.
  Until then another player's stats show as unknown.
