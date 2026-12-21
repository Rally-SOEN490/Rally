# AI usage

This file is Rally's project-level record of generative-AI use, required by [Code Quality Rubric §8](docs/course/soen-490/CODE-QUALITY.md#8-responsible-use-of-ai-generated-code). Keep it consistent with the source-file and pull request declarations described in [CONTRIBUTING.md](CONTRIBUTING.md#ai-use-and-contribution-declarations).

Each contributor records their own use. Do not guess another contributor's AI usage.

## Tools

Tools named in Rally's acknowledgments so far. Add any other tool you used.

| Tool           | Used for                                                                                                                           |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Claude Code    | RALLY-161, RALLY-140, RALLY-135: roles, organizer applications, email outbox, tests and docs. Other contributors add their own use |
| OpenAI Codex   | RALLY-149 (#171): lint/format configuration, PR quality checks, formatting baseline, documentation, and local verification         |
| GitHub Copilot | Automated pull request review comments; RALLY-112 (#134): tournament search, cards, filters, and tests                             |
| OpenAI             | RALLY-115 player cards, directory states, tests, and visual validation                                                             |
| Google Antigravity | RALLY-281 (#412): deduplicating the shared loading/error status and back-button components for SonarCloud                          |

## Tooling contributions

### RALLY-296: staging containers

Issue [#440](https://github.com/Rally-SOEN490/Rally/issues/440) follows the [RALLY-150 staging investigation (#172)](https://github.com/Rally-SOEN490/Rally/issues/172). OpenAI Codex generated the staging `Dockerfile`, Nginx configuration, Docker ignore rules, build workflow, and supporting documentation in `4191776` for [PR #441](https://github.com/Rally-SOEN490/Rally/pull/441). The contributor declared the container configuration 50% or more AI-generated. Codex addressed review feedback by adding pull request builds with placeholder web configuration, updating the web build to Node 24, pinning the base images, and running build and container checks.

The contributor confirmed that `69b5d60` (gitlink removal) and `6172106` (`.gitignore` update) had no AI assistance. All three published commit messages lack the acknowledgment line and issue reference checked by Rally's AI checklist.

Verification: local Linux AMD64 builds passed for `migrations`, `runtime`, and `web` using the committed lockfiles. The migration image applied all 32 migrations to a disposable PostgreSQL 17 database. The API and web containers passed their Docker health checks. `nginx -t` passed and Nginx served the exported Expo index. Local workflow checks covered the target matrix, triggers, archive conditions, and public configuration validation with complete, missing, and whitespace-only values. The revised workflow's GitHub execution and staging deployment remain pending.

### RALLY-149: pull request quality checks

Issue: [#171](https://github.com/Rally-SOEN490/Rally/issues/171). Pull request: [#263](https://github.com/Rally-SOEN490/Rally/pull/263). The new ESLint configurations, quality workflow, and shared Home/Search navigation renderer are 50% or more AI-generated. OpenAI Codex wrote the configuration, scripts, workflow, and CI documentation, and ran Prettier to establish a passing formatting baseline. Existing source-file declarations were preserved or normalized from their stated levels; missing historical levels remain for the original contributors to declare rather than being guessed. CI/configuration is recorded here separately because rubric §1 excludes it from substantive features.

Verification after merging the profile update from `main`: both projects' lint and formatting checks and TypeScript checks passed; the app's 208 tests and the API's 89 tests passed with coverage. API migrations ran only in isolated local PostgreSQL 17. Added navigation cases check that Home still pushes routes, Search still replaces them, and active/unavailable tabs do nothing. The shared renderer has full line, function, and branch coverage in this run. A static web export rendered 13 routes using dummy Firebase configuration. The new workflow previously passed `actionlint`. These are local results, not a deployment or a claim that the latest remote Sonar analysis has completed.

Problems and corrections: the first web export failed without Firebase configuration, so CI explicitly supplies dummy values and disables dotenv loading. Initial app lint found an unescaped JSX apostrophe and existing effect-state updates; the text was escaped without changing its displayed value, and the remaining search effect exception documents its existing request/reset lifecycle. Sonar then reported 18 duplicated new lines (3.7%) in the formatted Home/Search navigation. Their renderer is now shared while each screen retains its existing styles and navigation behavior; Sonar exclusions and thresholds were not relaxed. A later merge from `main` retained the profile thought/interests tests and their new migrations, resolving the formatting conflict in the users test file. Size/complexity warnings remain as required by #171. Legacy source files without an AI-contribution level still need their authors' declarations before contribution compliance can be claimed.

### RALLY-187: dependency and security scanning

Issue: [#248](https://github.com/Rally-SOEN490/Rally/issues/248). Pull request: [#355](https://github.com/Rally-SOEN490/Rally/pull/355). The Dependabot configuration, the CodeQL workflow, and the bot exceptions in the naming and SonarQube workflows are 50% or more AI-generated. Claude Code wrote them and the README section, and checked the Expo-managed package list against `expo/bundledNativeModules.json`. CI configuration is recorded here separately because rubric §1 excludes it from substantive features.

Verification: the AI checklist reports no problems. The CodeQL workflow ran on the pull request for both languages: `javascript-typescript` (87 rules) and `actions` (17 rules) completed with no alerts. Dependabot reads its configuration only from `main`, so its first pull requests appear after the merge and are not covered by this verification.

## Features with substantial AI assistance

List every substantive feature, as defined in [rubric §1](docs/course/soen-490/CODE-QUALITY.md#1-feature-implementation-and-volume-of-work), whose implementation had substantial AI assistance.

| Feature                          | Stories and pull requests                                                                                                  | AI-contribution level    |
| -------------------------------- | -------------------------------------------------------------------------------------------------------------------------- | ------------------------ |
| Tournament search and filters    | RALLY-112 (#134), PR [#309](https://github.com/Rally-SOEN490/Rally/pull/309)                                               | 50% or more AI-generated |
| Roles and organizer applications | RALLY-161 (#183), RALLY-140 (#162), RALLY-135 (#157), PR [#313](https://github.com/Rally-SOEN490/Rally/pull/313)           | 50% or more AI-generated |
| Tournament setup                 | RALLY-48 (#70), RALLY-49 (#71), RALLY-68 (#90), RALLY-51 (#73), PR [#315](https://github.com/Rally-SOEN490/Rally/pull/315) | 50% or more AI-generated |
| Real tournaments in Search       | RALLY-226 (#302), PR [#320](https://github.com/Rally-SOEN490/Rally/pull/320)                                               | 50% or more AI-generated |
| Player filtering | RALLY-115 / #137; [#311](https://github.com/Rally-SOEN490/Rally/pull/311) | 50% or more AI-generated |
| Tournament page                  | RALLY-225 (#301), RALLY-209 (#285), RALLY-68 (#90), PR [#322](https://github.com/Rally-SOEN490/Rally/pull/322)             | 50% or more AI-generated |
| Team sign-up                     | RALLY-36 (#58), RALLY-51 (#73), PR [#335](https://github.com/Rally-SOEN490/Rally/pull/335)                                 | 50% or more AI-generated |
| Manual team paid status | RALLY-54, pull request not opened yet | 50% or more AI-generated |
| Game set up                      | RALLY-281 (#412), PR [#418](https://github.com/Rally-SOEN490/Rally/pull/418)                                               | 50% or more AI-generated |
| Game set up: pools and playoffs  | RALLY-79 (#101), RALLY-81 (#103), pull request not opened yet                                                              | 50% or more AI-generated |
| Opt-in email printing            | RALLY-228 (#314), RALLY-309 (#463), PR [#465](https://github.com/Rally-SOEN490/Rally/pull/465)                             | 50% or more AI-generated |
| Schedule generation             | RALLY-83 (#105), RALLY-301 (#458), PR [#462](https://github.com/Rally-SOEN490/Rally/pull/462)                              | 50% or more AI-generated |
| Schedule editing                | RALLY-216 (#292), PR [#475](https://github.com/Rally-SOEN490/Rally/pull/475)                               | 50% or more AI-generated |
| Schedule tools: swap, lock, remove | RALLY-306 (#459), PR [#476](https://github.com/Rally-SOEN490/Rally/pull/476)                            | 50% or more AI-generated |
| Schedule publishing             | RALLY-217 (#293), pull request not opened yet                                                                              | 50% or more AI-generated |

## Feature descriptions

Describe at least half of the features listed above. Copy this template for each one:

```markdown
### <Feature name>

Pull requests: #<number>

<At most two paragraphs on what AI contributed and how the contributor reviewed and changed it.>

Verification: <tests or substantive review comments that check the behaviour, with links>

Problems and rejected suggestions: <generated code that was wrong, corrected, or rejected, or "None found">
```

### RALLY-115: Player filtering

Issue: [#137](https://github.com/Rally-SOEN490/Rally/issues/137). Pull request: [#311](https://github.com/Rally-SOEN490/Rally/pull/311).
OpenAI Codex generated the Players filter sheet, applied chips/count, player filtering, shared-interest sorting, profile level and saved interests, API support, migration and tests. The contributor selected **50% or more AI-generated**. Existing declarations were preserved. Vincent's separate positions and existing saved formats remain the basis; the user rejected a grouped Hitter option and the older story's additional looking-for-team filter in favor of the approved scope.

Verification covers every level, position and derived interest; combined selections, text search, Apply/dismiss/remove, missing preferences, stable sorting, profile save/failure, public response fields and older-client preservation. The final branch, including main’s removal of the cancelled gender setting, passed 316 app and 163 API tests; an independent main/#309 integration copy passed 323 app and 163 API tests. Both projects passed type, lint and formatting checks, and the app web export passed. Test/build evidence is recorded in PR #311. Phone-width web checks used actual Search/Profile components and the actual API with isolated fixture accounts/database; only authentication and the unavailable native image-picker module were replaced in the ignored preview. Corrections included strict level/competition-array validation, the newly supported format's old invalid-test fixture, navigation placeholder expectations, and test-state types. Overloaded parallel test runs caused unrelated timeouts, so those suites were rerun separately. Native visual interaction and real Firebase sign-in remain unverified; the native-control service could not start. Figma's call limit prevented a fresh export after the initial specified-frame capture. The remote branch history was preserved without a force-push; three inherited Search commits still lack AI acknowledgments and issue references. Current source declarations and the new filtering commit pass those checks. Review corrections follow main’s managed interest catalog, remove the proposed gendered competition preferences at the contributor’s request, restrict text search to names, expose public-field hints, add an empty-state filter reset and use shared theme colors for the skill selector. Current verification is recorded separately in PR #311.

### RALLY-112: Tournament search and filters

Pull request: [#309](https://github.com/Rally-SOEN490/Rally/pull/309).

GitHub Copilot contributed the tournament directory, search and filter behavior, filter sheet, tournament cards, translations, and behavior tests. The contributor reviewed the implementation against the story criteria and refined the tests to isolate each filter and verify multiple selections.

Verification: the app search tests cover tournament search, the filter UI, registration feedback, loading/error states, and cards; the tournament utility tests cover each filter independently and multiple selections. Native emulator/simulator comparison against Figma remains pending; use `Refs #134` rather than `Closes #134` in the PR description until that criterion is complete.

Problems and rejected suggestions: the original registration feedback used `Alert.alert`, which does not display on web; it is now an accessible inline notice on web while native retains its alert.

### RALLY-161, RALLY-140, RALLY-135: Roles and organizer applications

Pull request: [#313](https://github.com/Rally-SOEN490/Rally/pull/313).

Claude Code (Claude Opus 5.5) planned the work with Hoang Vu, then wrote the account roles, the permission module and route hook, the organizer application API, the email outbox and Resend sender, the migrations, the Settings request sheet, the reviewer page, the tests and the architecture documents. Hoang made the design decisions: three account roles with captain scoped to one team in one tournament and staff left to #79; review through an emailed link that anyone holding it can use, instead of an admin list in the app; the first decision wins; reviewer emails in an environment variable; 14-day expiry; and applying again at once after a denial. He reviewed the plan against the existing issues and tested the flow manually with a real Resend email.

Verification: [permission tests](apps/api/test/permissions.test.ts), [route hook tests](apps/api/test/authorization.test.ts), [account role tests](apps/api/test/account-role.test.ts), [application tests](apps/api/test/organizer-applications.test.ts), [review tests](apps/api/test/organizer-review.test.ts) and [outbox tests](apps/api/test/email-outbox.test.ts) run against PostgreSQL, including simultaneous requests and decisions. The [request sheet](apps/app/tests/components/organizerApplicationSheet.test.tsx), [review page](apps/app/tests/app/organizer-review.test.tsx) and [client](apps/app/tests/lib/organizer-applications.test.ts) tests cover the app.

Problems and rejected suggestions: Hoang's manual test found that clicks inside the request sheet closed it on the web, because the sheet was nested in the tap-to-close backdrop; the backdrop now sits behind the sheet, with a regression test. A test assumed Fastify rejects unknown request fields, but it removes them; the test now checks that a `status` sent with an application is ignored. Making `role` required on the app's user type broke 51 test fixtures, so it is optional and a missing role is treated as a player. A second PostgreSQL (Postgres.app) on port 5432 blocked `prisma migrate dev`, so the migrations were generated from a schema diff and checked against the test database. Rejected: one pull request per issue (Hoang chose one pull request), requiring an admin login on the review page (#157's wording), and committing the reviewer emails to the public repository.

### RALLY-48, RALLY-49, RALLY-68, RALLY-51: Tournament setup

Pull request: [#315](https://github.com/Rally-SOEN490/Rally/pull/315).

Claude Code (Claude Opus 5.5) planned the work with Hoang Vu, then wrote the tournaments API (setup fields, divisions, publishing, deleting drafts, Montreal time conversion), the migration with its check constraints, the Events Organizer section, the two setup steps, the date and time fields, the leave confirmation, the tests and the architecture document. Hoang made the decisions: follow his Figma mock-up, browser and phone date pickers, plain-text descriptions (rich text stays #286), drafts that need only a name, Montreal time for everyone, "Create tournament" publishing, deleting drafts from the Events page, asking before leaving with unsaved changes (including Android's back button and the iOS swipe), and registration opening and closing no later than the start. He tried the screens locally, which is how the back-arrow gap below was found.

Verification: [setup and permission tests](apps/api/test/tournaments.test.ts), [division and publishing tests](apps/api/test/tournament-divisions.test.ts), [rule tests](apps/api/test/tournament-rules.test.ts) and [Montreal time tests](apps/api/test/montreal-time.test.ts) run against PostgreSQL, including a publish racing a division removal. The [Events](apps/app/tests/app/events.test.tsx), [setup](apps/app/tests/components/tournamentSetup.test.tsx), [divisions](apps/app/tests/components/tournamentDivisions.test.tsx), [leave confirmation with the real navigator](apps/app/tests/app/tournament-leave.test.tsx) and [web date field](apps/app/tests/components/dateTimeField.web.test.tsx) tests cover the app.

Problems and rejected suggestions: installing the date picker with npm 11 rewrote the app's lockfile in a way npm 10 (the Docker image) rejects; Claude first called the change harmless, and Hoang's Docker build failed, so the lockfile was regenerated with npm 10 and checked with both. Fastify's validator turned `courts: 0` into `null` instead of rejecting it; nullable fields now list their types, with tests. `prisma format` removed the schema's AI declaration and realigned every model, so its output was discarded. Expo Router's generated route types don't include new screens until `expo start` runs, so screen links go through one typed helper. Hoang found that the back arrow left without saving or asking, then asked to cover Android's back button and the iOS swipe; a test then found that a "leaving on purpose" flag could outlive the save it was set for, which was fixed. Rejected: the "Ours (latest)" mock-up (it lacked courts and the registration-open date), a rich-text editor in this PR, and adding Search (#302) and registration (#58, #301) to it. HaichuanLi's review on #315 found three gaps, each now covered by a test: tournament and division ids that weren't real UUIDs reached the database and returned 500 instead of 400; the database check on division levels let a missing list or a blank level through, so a new migration tightens it; and the players' Events placeholder text wasn't in the translation file.

### RALLY-226: Real tournaments in Search

Pull request: [#320](https://github.com/Rally-SOEN490/Rally/pull/320).

Claude Code (Claude Opus 5.5) wrote the `GET /tournaments` route that lists published tournaments that haven't ended for any logged-in account, the app's switch from mock data to that route, the card that combines a tournament's divisions, the filters on real formats, types and levels, the tests and the architecture notes. Hoang Vu made the decisions: replace the mock filters with the real fields (dropping Surface and Team size), one card per tournament that combines its divisions, and leaving the Register button's link to the tournament page for RALLY-225.

Verification: [Search route tests](apps/api/test/tournament-browse.test.ts) run against PostgreSQL and cover drafts, ended and in-progress tournaments, the order, the exact fields sent, logging in, and that the organizer routes still turn players away. The [filter tests](apps/app/tests/lib/tournaments.test.ts) and [Search screen tests](apps/app/tests/app/search.test.tsx) cover the card and filters on real data.

Problems and rejected suggestions: filtering each field separately would have shown a tournament for "6v6" and "Under $50" when only its 2v2 was under $50, so one division now has to match every division filter. The date filter compares the Montreal start date as written instead of converting it. Rejected: keeping a Surface filter, which no tournament stores, and adding a tournament page in this PR. vtaing10's review on #320 found that Search didn't reload when the player came back to the tab, so a tournament published from Events stayed hidden; it now reloads on focus, with a test using the real tab navigator.

### RALLY-225, RALLY-209, RALLY-68: Tournament page

Pull request: [#322](https://github.com/Rally-SOEN490/Rally/pull/322).

Claude Code (Claude Opus 5.5) planned the work with Hoang Vu, then wrote the change to `GET /tournaments/:id` (published tournaments for any logged-in account, drafts only for their organizer, and the sign-ups state worked out on the server), the tournament page with its player and organizer views, the links from Search and the Events page, the tests and the architecture notes. Hoang made the decisions: follow the Nov 2 "Player sign-up" mock-ups, one pull request for the three issues, a Sign up button that says registration isn't available until RALLY-36, team counts shown but not tappable and "Registered teams" greyed out until teams exist, and no Share link, "…" menu or Map button.

Verification: [page route tests](apps/api/test/tournament-page.test.ts) run against PostgreSQL and cover who sees a published tournament or a draft, the exact fields each viewer gets, and the three sign-up states. The [page tests](apps/app/tests/components/tournamentPage.test.tsx) cover the player and organizer views, one or several divisions, closed, not yet open and full tournaments, a bare draft, loading, errors and going back; the [Search](apps/app/tests/app/search.test.tsx), [Events](apps/app/tests/app/events.test.tsx) and [routing](apps/app/tests/app/routing.test.tsx) tests cover opening it.

Problems and rejected suggestions: the issue asked for team lists and a "Create a team" button under each division, but the agreed mock-ups have one Sign up button for the whole tournament, and teams don't exist yet, so those parts move to RALLY-36 and RALLY-38. Making `GET /tournaments/:id` public meant the setup screens could have loaded another organizer's published tournament, so they now refuse one that isn't the caller's. On the Search card, a disabled "Full" button would have blocked opening a full tournament's page, so the whole card is now the button. The Figma tool-call limit ran out while planning, so the organizer's view was read from the mock-up's layer names rather than its picture. Rejected for now: Share link, the "…" menu and the Map button. Review on #322 found that a demoted organizer could still open their drafts on the page, that dates mixed the phone's language with English month names, and that the sign-up text keys were hard to follow; all three were fixed with tests before merging.

### RALLY-36, RALLY-51: Team sign-up

Pull request: [#335](https://github.com/Rally-SOEN490/Rally/pull/335).

Claude Code (Claude Opus 5.5) wrote the teams module (`teams` and `team_members` tables, migration, `POST /tournaments/:id/teams`), the interfaces between the teams and tournaments modules, the real team counts and `myTeam` on tournament responses, the "Create a team" sheet with its review step, the tests and [the teams architecture notes](docs/architecture/teams.md). Hoang Vu made the decisions: teams have no player limit, any account (the tournament's organizer included) can sign up a team, team names are unique ignoring case and spaces, a review step showing the price before signing up, and staying on the tournament page afterwards with "You're captain of …" in the bottom bar.

Verification: [team tests](apps/api/test/teams.test.ts) run against PostgreSQL and cover creating a team, the name, one-team-per-tournament, sign-up window and full-division rules, two sign-ups at once for the last spot, the same name and the same player, drafts and missing tournaments, invalid requests, and the database constraints on their own. The [sign-up tests](apps/app/tests/components/teamSignUp.test.tsx) cover the sheet from picking a division to the confirmed team, the price note, refusals that keep what was typed, the counts fetched again after a sign-up or a 409, and the organizer's totals; the team tests also cover deleting a captain's account; the [page tests](apps/app/tests/components/tournamentPage.test.tsx) cover the viewer's team in the bottom bar.

Problems and rejected suggestions: `prisma format` rewrote the whole schema file and dropped its AI declaration, so the change was redone by hand. Fastify silently dropped unknown fields in the sign-up request until the schema listed the allowed names. The Figma tool-call limit ran out after one screenshot, so the "Create a team" and "After" mock-ups were read from their layer names. Left for RALLY-38 and RALLY-46: the "Join a team" choice, the "Open to join requests" switch, the live name check and "View my team". Not decided yet: what deleting an organizer's account should do to tournaments that have teams. Review on #335 found that the page added one to team counts that could be out of date, that a division filling up during sign-up still showed spots, that a captain deleting their account left an empty team holding its spot and name, and that the sheet's colours didn't use the app theme (`rallyTheme`). All four were fixed, the first three with tests that fail without the fix; a test also caught an older refresh answer hiding a new team, now ignored. Hoang kept the organizer able to sign up a team in their own tournament.

### RALLY-54: Manual team paid status

Pull requests: not opened yet.

GitHub Copilot implemented the organizer-only API operation, repository update, registered-team status chip and confirmation sheet, and read-only payment status on a team's own page for its captain and players. The chip opens a confirm/cancel sheet; confirming changes status, and paid teams show when they were marked. The implementation uses the existing `paidAt` flag and stores no amount or payment details. The source-file declarations are **50% or more AI-generated**.

Verification: all 17 registered-team screen tests and 20 team-page screen tests pass, including organizer visibility, confirmation, cancel, timestamp copy, server-confirmed updates, and read-only status for members only. The API team-list integration tests pass (15 tests), including timestamp visibility and authorization; the team-page API integration tests pass (47 tests), including captain/player access and outsider privacy. App typecheck, scoped app/API lint, and formatting checks pass.

Problems and corrections: the first confirmation test exposed a missing `SheetFrame` import, which was added; an assertion was narrowed to the specific team's status because multiple teams can show the same status. No payment amount, method, or transaction record was added.

### RALLY-281: Game set up

Pull request: [#418](https://github.com/Rally-SOEN490/Rally/pull/418).

Claude Code (Claude Opus 5.5) found the story's mock-ups on Figma's Mock-Up page (Nov 25), then wrote the organizer's Game set up button on the tournament page, the division list (skipped for a tournament with one division), the division's page with its Pools, Playoffs and Schedule tabs, the tests and the architecture notes. It ran the app against a local API and database with seeded tournaments and a test organizer account, took the screenshots and recording, and compared each screen with the mock-ups side by side. Hoang Vu wrote the story and the mock-ups. François chose to have Claude Code build it from them.

Verification: the [Game set up tests](apps/app/tests/components/gameSetup.test.tsx) cover the division list, the one-division redirect, no divisions, someone who isn't the organizer, loading errors, the tabs and going back. The [page tests](apps/app/tests/components/tournamentPage.test.tsx) cover who sees the button and where it opens; the [routing tests](apps/app/tests/app/routing.test.tsx) cover the new addresses.

Problems and corrections: the shared tab toggle set `accessibilityState.selected`, which react-native-web drops, so no tab was marked selected on the web. It now sets `aria-selected`, which also fixes Search. The button's icon made its accessible name differ from its label until it got one. Hoang's prototype artifact wasn't shared with this account, so only the Figma mock-ups were used. The Pools, Playoffs and Schedule tabs only say they're coming soon; their screens are #101, #103 and the schedule stories. After review, OpenAI Codex clarified the missing-division message and added a test for opening Game set up from a draft with divisions. SonarCloud then flagged 25 duplicated lines between the page and team loading screens; Google Antigravity unified `BackButton` and `PageStatus` in `loadPage.tsx` so `teams/loading.tsx` reuses them.

### RALLY-79, RALLY-81: Game set up pools and playoffs

Pull request: not opened yet.

Claude Code (Claude Opus 5.5) wrote the whole implementation from Hoang Vu's requirements document (Dec 2) and his clickable prototype: the shared rules in `apps/shared/game-setup.ts` (match formats, pool and playoff validation, the snake distribution, seeding and the bracket preview), the migration and Prisma models, the `game-setup` API module and its interfaces with the tournaments and teams modules, the division progress on the organizer's page, the Pools and Playoffs tabs, Assign teams with drag and drop (react-native-gesture-handler and Reanimated) and its accessibility actions, Edit round format, the tests and the architecture notes. Hoang wrote the requirements, made their DECISION choices and answered the questions asked before coding: one pull request for both stories, errors kept as one `{ message }` rather than per field.

Verification: the [shared rule tests](apps/api/test/game-setup-rules.test.ts) and [API tests](apps/api/test/game-setup.test.ts) (94 tests) run against PostgreSQL and cover the defaults, saving pools in place and swapping two names, duplicate names, cross-pool with one pool, every way an assignment can be wrong, the assignment surviving a rename and cleared by a size change, a team added or deleted afterwards, the playoff and round limits, the division progress, and the owner, another organizer, an admin, a player and no login. The [Pools and Assign teams tests](apps/app/tests/components/gameSetupPools.test.tsx), the [Playoffs and Edit format tests](apps/app/tests/components/gameSetupPlayoffs.test.tsx) and the [draft helper tests](apps/app/tests/lib/game-setup.test.ts) (48 tests) cover the PDF's app cases. Both apps' full test suites, the API typecheck, lint and the web export passed locally.

Problems and corrections: Prisma's engine download was blocked in Claude's environment, so the migration was written by hand and applied with `psql`; `prisma migrate dev` should be run once locally to confirm the schema and migration match. `prisma format` rewrote the whole schema again, so the change was redone by hand. The API's CORS settings and the app's request helper didn't allow PUT, so both were changed. React Compiler lint rejected the first drag code (refs read during render, a shared value changed with `.value`); it now keeps the drag's state in a small class and uses `.set()`. Drag and drop was not tried on a phone or in a browser here: only through the accessibility actions in tests.

### RALLY-228, RALLY-309: Opt-in email printing

Pull request: [#465](https://github.com/Rally-SOEN490/Rally/pull/465).

Claude Code (Claude Opus 5.5) wrote the change from the task (#314): the `EMAIL_DELIVERY=log` setting and its startup checks, the choice of email transport, the API turning organizer applications off when no email can go out (503 when applying, `applicationsOpen` on `GET /organizer-applications/me`), the app's "Requests are paused" state, the tests and the documentation. It chose to start the API with applications turned off rather than refuse to start: that is safe whatever `NODE_ENV` is and keeps the API running for developers who set nothing. The choice and its reasons are in the [organizer applications architecture](docs/architecture/organizer-applications.md#email-delivery-outbox), for review in the pull request. It ran `main`'s API and this branch against a local database and the web app, took the before and after screenshots and the recording, and checked the API log in each case. After Hoang Vu's review, it changed the error handler to show a server error's message only when it is marked `expose: true`, and made the email sender give up on emails older than 14 days, even when emails are off.

Verification: the [config tests](apps/api/test/config.test.ts) cover printing only with the opt-in under every `NODE_ENV`, an invalid value, a key and the opt-in together, and production refusing both a missing key and the opt-in. The [outbox tests](apps/api/test/email-outbox.test.ts) cover choosing no transport, the log transport or Resend, and giving up on emails older than 14 days with emails off or on, while keeping newer ones and leaving one a sender is working on. The [error tests](apps/api/test/errors.test.ts) cover a 503 that isn't marked getting the generic message. The [application tests](apps/api/test/organizer-applications.test.ts) cover a turned-off API answering 503 with nothing saved or queued, `applicationsOpen` on `/me`, and a link sent earlier still being decided. The [request sheet](apps/app/tests/components/organizerApplicationSheet.test.tsx) and [client](apps/app/tests/lib/organizer-applications.test.ts) tests cover the paused state and an older API that doesn't send `applicationsOpen`. Manually, with no key and no opt-in, the API printed no email and the sheet said requests were paused; with `EMAIL_DELIVERY=log`, the form worked and the email was printed. In production, the API refused to start without a key and with the opt-in.

Problems and corrections: while taking the screenshots, the sheet's last button was cut off on the web: its `maxHeight: "92%"` was measured against its own wrapper, which is as tall as the sheet's content. The limit now sits on the wrapper. The Expo web server had been started in CI mode, which doesn't watch files, so the first "after" screenshots showed the old sheet; they were retaken after a restart. Staging and production still need their own Resend key, verified domain, `EMAIL_FROM` and `NODE_ENV=production`, and a check of the staging log after an application. Those wait for the deployments (#172, #189).

### RALLY-83: Schedule generation

Pull request: [#462](https://github.com/Rally-SOEN490/Rally/pull/462).

Claude Code (Claude Opus 5.5) was used to help. From Vincent's spike (#362) and Figma mockups, it wrote the scheduling module (`apps/api/src/modules/scheduling/`: the greedy scheduler and rule checker from the spike, building the matches from Game set up, the routes and the schedule tables), the Schedule tab (`apps/app/src/components/tournaments/gameSetup/schedule*`), the tests and `docs/architecture/scheduling.md`. Vincent chose the scope and the behaviour, added the rate limit on Generate, and reviewed the tab on the iOS simulator and the web.

Verification: the [generator matrix tests](apps/api/test/schedule-matrix.test.ts) generate schedules for every team count from 2 to 32, uneven pools, brackets of 2, 4, 8 and 16 with and without a 3rd place game, 1 to 10 courts, several days and divisions, daily limits and both referee modes, and check every rule on each. The [route tests](apps/api/test/schedule.test.ts) cover Generate, saving the draft, what doesn't fit, out-of-date drafts, cross-pool divisions, the rate limit and permissions; the [scheduler tests](apps/api/test/scheduling.test.ts) cover referees, rest, the daily limit and the end of the day. The [Schedule tab tests](apps/app/tests/components/gameSetupSchedule.test.tsx) cover the options, the days, Generate and the grid. The tab was run end to end on the iOS simulator and the web.

Problems and corrections: the matrix tests showed that cross-pool divisions were scheduled as plain round robins, so they now wait for RALLY-213. On the iOS simulator the grid's columns didn't line up and Generate left the new grid off-screen; both were fixed. After Hoang Vu's review: the scheduler closed a court for the rest of the day when its most urgent match was too long, even if a shorter one fit, and now places the most urgent match that fits; `prisma format` had reformatted unrelated models, which were restored; and the ordinals in the bracket placeholders ("1st A") moved to the translation file.

### RALLY-216: Edit the schedule

Issue: [#292](https://github.com/Rally-SOEN490/Rally/issues/292). Pull request: [#475](https://github.com/Rally-SOEN490/Rally/pull/475).

Claude Code (Claude Opus 5.5) was used to help. From Vincent's Figma mockups (section 3, "Change a match"), it wrote the changes endpoint (`POST /tournaments/:id/schedule/changes`, with a preview that saves nothing), the problem codes that name the teams involved, the move sheet, dragging a match onto another cell, the problems list, placing matches that didn't fit, and the tests. Vincent chose to build editing in this iteration and how a move behaves: a move that breaks a rule is still saved, and its errors block publishing (RALLY-217).

Verification: the [edit tests](apps/api/test/schedule-edit.test.ts) cover moves onto free and busy courts, team and referee clashes, the day's hours, playoff order, the daily limit, preview, placing a match that didn't fit, refused changes and permissions, and that only the problems a change brings are reported. The [Schedule tab tests](apps/app/tests/components/gameSetupSchedule.test.tsx) cover the move sheet, the problem shown before a move, a failed move, cancelling, the problems list and placing a match. The tab was checked on the iOS simulator.

Problems and corrections: on the iOS simulator the sheet's Day, Start time and Court fields collapsed because they used a style meant to share a row's width; they now take their own height. After rebasing onto main, the problem keys are sorted with `localeCompare`, as asked in #462's review.

### RALLY-306: Swap, lock and remove matches

Issue: [#459](https://github.com/Rally-SOEN490/Rally/issues/459). Pull request: [#476](https://github.com/Rally-SOEN490/Rally/pull/476).

Claude Code (Claude Opus 5.5) was used to help. From Vincent's Figma mockups, it wrote the Swap, Remove and Lock changes on the changes endpoint, the scheduler change that keeps locked matches in place when the organizer generates again, the tool bar above the grid, the Undo toast, and the tests. Vincent chose the behaviour from his mockups.

Verification: the [tool tests](apps/api/test/schedule-tools.test.ts) cover swapping the final and the 3rd place game, each match keeping its length, a swap that breaks the playoff order, removing a match and placing it again, and locks: a locked match can't be moved, swapped or removed, and Generate keeps it while moving unlocked ones back. The [generator matrix tests](apps/api/test/schedule-matrix.test.ts) check that other matches keep clear of a locked match's court and teams, a locked final still comes after the semifinals, locking every match gives the same schedule back, and dedicated referees. The [Schedule tab tests](apps/app/tests/components/gameSetupSchedule.test.tsx) cover each tool with Undo, the question before a swap that breaks a rule, and a failed change.

Problems and corrections: main's end-of-day fix from #462's review and the locked-match logic both changed the scheduler's main step, so they were merged by hand; choosing the next match moved into its own function to stay under the complexity limit. The branch and its comments first used the wrong key (RALLY-302); they now use RALLY-306.

### RALLY-217: Publish the schedule

Issue: [#293](https://github.com/Rally-SOEN490/Rally/issues/293). Pull request not opened yet.

Claude Code (Claude Opus 5.5) was used to help. It wrote the publish endpoint (`POST /tournaments/:id/schedule/publish`, which copies the draft into the published schedule in one transaction, one version up), the published schedule for players (`GET /tournaments/:id/schedule/published`), the migration, the publish summary from Vincent's Figma mockups, and the tests. Vincent chose what blocks publishing from his spike (#362): errors, matches off the grid and pools changed since Generate block it, and warnings need the organizer's acknowledgement.

Verification: the [publish tests](apps/api/test/schedule-publish.test.ts) cover the first version, publishing again, that players never see the draft or a newer Generate until it is published, each thing that blocks publishing, acknowledging warnings, that only the organizer publishes, who can see the published schedule, and a large single pool. The [Schedule tab tests](apps/app/tests/components/gameSetupSchedule.test.tsx) cover publishing from the summary, warnings, the reasons Publish is off, unpublished changes and a refusal from the server.

Problems and corrections: None found. The schedule notification (#297) and the player screens (RALLY-90) are not part of this work, so #293 stays open.

## Additional assisted work

### RALLY-115: Player browsing

Issue: #137. Pull request: [#262](https://github.com/Rally-SOEN490/Rally/pull/262).
This browsing-only increment leaves filtering open; displaying records and styling
are not counted as a separate substantive feature under rubric §1. The local
integration incorporates current main, including #256 and the shared tab navigation.

OpenAI Codex generated the player-card presentation, directory loading/error/empty
states, retry behavior, translations, tests, and stable directory ordering. The
contributor selected **50% or more AI-generated**. The updated Figma card has four
statistic tiles, one interests section with overflow, and View profile/Message
actions. Unavailable data remains explicit and unavailable actions stay disabled.
Codex also resolved the main integration conflicts and applied the shared review-pr
checklist. Main's navigation, account, profile, settings, and API contracts were preserved.

Verification: [card tests](apps/app/tests/components/playerCard.test.tsx),
[search tests](apps/app/tests/app/search.test.tsx),
[shared navigation tests](apps/app/tests/app/tabs-layout.test.tsx), and
[directory integration tests](apps/api/test/users.test.ts). The integrated local app
passed 285 tests; the API passed 147 tests. Both projects passed type, lint, and
format checks, with existing size/complexity warnings. Android API 29 testing used
the supplied navigation development build, actual Search/Home/shared navigation,
and an isolated session/database fixture. It covered case-insensitive search,
loading, empty/no-match states, retry preserving input, keyboard dismissal, disabled
actions, scrolling, and Home/Search state retention. Separate native card fixtures
verified interest overflow, Android Back, and narrow-width long names. The supplied
APK lacks main's image-picker module, so Profile alone was replaced in the ignored
preview harness; Profile and real Firebase sign-in are not end-to-end verified.
No web or iOS checks were run for this revision.

Corrections: fixed a broad font mock, asynchronous test cleanup, narrow-width
wrapping, clipped chip text, and native SVG button-edge artifacts using exact Figma
3x PNG exports. Current assets and typography were compared with the specified
Figma card; platform rasterization differences remain. The initial parallel test
run hit resource-contention timeouts; API rerun and the full serial app run passed
without increasing timeouts. Committed screenshots were removed from the proposed
tree and fresh Android Search captures prepared as PR attachments. Existing
contribution levels were preserved, including extracted styles. Three inherited
Search Toggle commits lack AI acknowledgments; their authors' history was not
rewritten. Human review, current remote CI, and stakeholder signoff remain pending.

## AI-use acknowledgment

Claude Code drafted this file's structure. The contributors complete its content.
