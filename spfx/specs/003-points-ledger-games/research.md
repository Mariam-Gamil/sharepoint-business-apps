# Research: Points Ledger and Mini Games

No NEEDS CLARIFICATION items remained in the Technical Context. Each decision below settles a design question that the spec leaves to implementation.

## R1. Who the player is and how the key is built

- **Decision**: The player key is `pageContext.user.email`, lowercased and trimmed. If it is empty, the key falls back to `pageContext.user.loginName`, lowercased, with every `|` replaced by `_`. `Player` is written as `PlayerId`, read once per service instance from `web.currentUser.select('Id')`, which is the same pattern as `ReviewService._userId`. `Title` is `pageContext.user.displayName`.
- **Award key**: `<user>|<awardType>|<YYYY-MM-DD>`, for example `user@contoso.com|minigames|2026-03-14`. The award type for Mini Games is `minigames` (one award per day across all games; spec Assumptions).
- **Practice key**: `<user>|minigames-practice|<YYYY-MM-DD>|<playId>`. `playId` is 12 hex characters from `crypto.getRandomValues`, falling back to time plus `Math.random`. It is unique per play, so it never collides with the award key (FR-012).
- **Contract for all sources**: every key MUST have the local date as its third `|` segment. Future sources follow the same format.
- **Rationale**: This matches the spec's example. An email has no `|`, so the segments parse safely. Keys stay well under the 255-character limit of a Text column.
- **Alternatives rejected**: the login name (it contains `|` and claim prefixes); the user Id (site-specific, and unreadable in the list).

## R2. Reading total and today's points

- **Decision**: One paged query: `items.select('Points','ActivityKey').filter('PlayerId eq <id>').orderBy('ID').top(5000)`, read with the async page iterator (the same helper approach as `ReviewService.pagesOf`). The pure functions `sumTotal(rows)` and `sumForDate(rows, today)` compute both numbers. "Today" rows are rows whose key date segment equals the user's local date (R3).
- **Rationale**: `Player` is indexed, and the ID order is always indexed, so the query stays inside the list view threshold even when the list has millions of items. A user's own history is small (well under 5,000 rows a year). The page iterator covers the rare case of a user with more.
- **Alternatives rejected**: a stored running total (it can drift, and needs edit rights); a list view with totals (not available through REST for a filtered sum); filtering on `ActivityDate` (another timezone conversion on read, see R3).

## R3. "Today" and the ActivityDate column

- **Decision**: `localDateKey(now)` returns the user's device date as `YYYY-MM-DD`, built from `getFullYear()`, `getMonth()` and `getDate()` (FR-010). This one string is used in the key and for the "today" check. `ActivityDate` is written as midnight of that date in the site's timezone, converted to UTC with `web.regionalSettings.timeZone.localTimeToUTC(...)`, so the list shows the user's date in any site timezone.
- **Rationale**: Date-only columns are stored as site-local midnight in UTC. Writing `T00:00:00Z` shifts the shown date by a day on sites east or west of UTC. Daily rules use the key's date segment, which has no timezone math and always agrees with `ActivityDate`, because both come from the same local date at write time. This keeps the spec's meaning (FR-006: today's rows are those with today's ActivityDate) without reading timezones back.
- **Alternatives rejected**: writing noon UTC (wrong for UTC+12/+13 sites); reading `FieldValuesAsText` (locale-dependent formats).

## R4. Once-a-day award and the two-tab race

- **Decision**: `recordPlay(play)` does the following:
  1. Unless the play is already known to be practice, it checks `items.select('Id').filter("ActivityKey eq '<escaped key>'").top(1)`.
  2. If no row exists, it adds the award row (points from `pointsForGame`).
  3. If the add fails with a duplicate-value error, it adds a 0-point practice row with a practice key and returns `{ outcome: 'practice', reason: 'raceLost' }` (if the pre-check found a row, the reason is `alreadyAwarded`).
  4. Any other failure throws a `ServiceError`. The UI shows "Your points were not saved", and no second add is attempted (FR-014).
- **Detecting a duplicate**: SharePoint rejects the add with a `SPDuplicateValuesFoundException` / "duplicate values were found" message. The status can be 400, 409 or 500. `isDuplicateKeyError(error)` matches the message text, and the service maps it to the existing `Conflict` kind.
- **Eligibility before a game**: `getSummary()` also returns `awardedToday`, which is true when a row with today's award key exists in the rows already read. The banner shows "You can earn points today" or the practice message (FR-028).
- **Rationale**: The pre-check gives the right message without a failed request. The unique constraint is the real guard (FR-011, SC-002).
- **Alternatives rejected**: client-side locks or localStorage (they don't work across devices); editing a "claimed" row (rows are append-only).

## R5. Permissions

- **Decision**: The provisioning script:
  - breaks inheritance on the list only;
  - keeps the site Owners group at Full Control;
  - creates the custom permission level **"Points Contributor"** with `ViewListItems`, `AddListItems`, `OpenItems`, `ViewVersions`, `ViewPages`, `Open`, `UseRemoteAPIs` (needed for the web part's REST calls) and `BrowseUserInfo`, but no Edit or Delete;
  - grants it on the list to the site's associated Members and Visitors groups;
  - sets the list's item-level setting `WriteSecurity = 2` (edit own items; with no Edit permission, users can't edit even their own rows).
  - leaves `ReadSecurity = 1` (read all items).
- **Rationale**: This meets FR-008 and SC-007, and the spec's "only add" rule. The web part reads and shows only the current user's rows (FR-007).
- **Change (2026-12-10, owner decision)**: read-own (`ReadSecurity = 2`) was planned for privacy. SharePoint refused it when provisioning Dev: "A list for which users can only view their own items cannot have fields that enforce unique values." The unique ActivityKey (FR-011) was kept, so players can see other players' rows if they open the list directly.
- **Known limit (documented in the business-cycle doc)**: points are calculated in the browser. A technical user could post a row with any `Points` value through REST. `Details` keeps the raw score for audit. This is acceptable for an engagement feature; server-side scoring would need a flow or Azure Function and is out of scope.

## R6. Provisioning a unique column

- **Decision**: An `Ensure-UniqueIndex` helper:
  - sets `Indexed = $true`, then `EnforceUniqueValues = $true`, on `ActivityKey`;
  - stops with a clear error if existing duplicate values block it.

  Other helpers:
  - An `Ensure-RoleDefinition` helper creates "Points Contributor" only if it is missing.
  - A list-level settings step sets WriteSecurity only if it differs, and prints what changed. ReadSecurity is left alone (see R5).
  - `Source` is created as a Choice column with "Mini Games" and "Daily Check-in". New values are added by an additive `Ensure-Choice` step.
- **Rationale**: SharePoint needs a column to be indexed before it can enforce unique values. Every step checks first, so a second run changes nothing (CLAUDE.md).

## R7. Points scaling (spec FR-027)

- **Decision**: Pure `pointsForGame(game, raw, settings)`:
  - **Word Scramble**: `round(10 * correct / wordsInRound)`.
  - **Tower Stack**: `min(10, floor(blocks / divisor))`, where the divisor is 3 on Easy, 2 on Normal and 1 on Hard.
  - **Acronym Match**: `max(1, 10 - (moves - pairs))`.

  The result is always clamped to an integer from 0 to 10. `Details` JSON: `{ "game", "rawScore", "durationMs", "difficulty"?, "wordsInRound"?, "pairs"?, "practiceReason"? }`.

## R8. Game implementation and accessibility

- **Word Scramble**:
  - Logic: `scramble(word, rng)` re-shuffles until the result differs from the word. Words of length ≤ 2, or with all letters the same, are not used.
  - `isCorrect` compares with `trim().toLowerCase()`.
  - UI: a labelled TextField, Submit and Skip buttons, a progress text ("Word 2 of 5"), and an aria-live result line.
- **Tower Stack**:
  - Engine (`src/logic/towerStack/engine.ts`, no three.js or DOM): state `{ blocks: {x, width}[], moving: {x, width, dir}, baseSpeed, speed, lastDrop, lastCut }`.
  - `step(state, dtMs)` moves the block. `drop(state)` snaps a Perfect drop (within 0.02 of the block below, no cut), otherwise cuts the overhang (reported as `lastCut` for the falling animation), or ends the game when there is no overlap.
  - Start speed (container widths per second): Easy 0.35, Normal 0.55, Hard 0.8. Speed curve: +4% of the start speed per block stacked, capped at 2× (decision 2026-12-10).
  - Rendering (change 2026-12-10): three.js 0.184 with WebGL, bundled from npm (no CDN), named imports only. The 3D layer (`components/towerStack/TowerScene.ts`) is a dynamic `import()`, so the three.js chunk downloads only when a page shows Tower Stack. Transparent renderer so the theme shows through; orthographic camera at an angle (isometric look); a fixed colour palette lit by ambient and directional lights (lighter tops, darker sides).
  - Loop: `requestAnimationFrame` with delta time (a frame counts at most 100 ms), pixel ratio capped at 2, `ResizeObserver` for size, paused while the tab is hidden. On unmount the frame is cancelled and the geometry, materials and renderer are disposed (with `forceContextLoss`), so several instances on one page don't leak.
  - WebGL is checked before loading; without it, or if the chunk fails to load, a friendly message replaces the game.
  - Input: a large Drop button (click or tap), plus Space and Enter while the game area has focus.
  - Accessibility: the canvas has an `aria-label`; a live region announces the height, "Perfect" and "Game over". With `prefers-reduced-motion`, the camera moves instantly and the falling animation is skipped (the block itself still moves: the game needs it).
  - Alternatives considered: the earlier DOM (div) rendering, kept simpler but flat; a CDN copy of three.js, rejected (no data or code from outside the tenant's bundle).
- **Acronym Match**:
  - Logic: `parsePairs` reads `ACRONYM | Meaning` lines and ignores invalid and duplicate acronyms. `buildDeck(pairs, count, rng)` builds the deck. A reducer handles `flip(i)`: two face-up cards that don't match are turned back by an explicit `hideMismatch` action after 800 ms, and input is ignored in the meantime.
  - UI: a grid of `<button>` elements with `aria-label` ("Card 3, face down" / "Card 3, HR"), `aria-pressed`, and a status line with moves and matched pairs.
- **Shared rules**: every status is given in text (no color only); focus is visible; the layout is a CSS grid that wraps at narrow widths; colors come from theme tokens.

## R9. Property pane

- **Decision**: The fields are:
  - a game dropdown;
  - a list name text field (default "Points Ledger");
  - for Word Scramble: words (multiline) and words per round (3–20, default 5);
  - for Tower Stack: difficulty (dropdown, default Normal);
  - for Acronym Match: pairs (multiline) and number of pairs (2–12, default 6).

  `getPropertyPaneConfiguration` builds the game group from the selected game. `webPartSettings.ts` holds pure `effective*` functions that return defaults when a value is empty or invalid (FR-021), plus `onGetErrorMessage` validators that warn the editor.
- **Theme**: `supportsThemeVariants: true`, with `ThemeProvider` from `@microsoft/sp-component-base` passed to a Fluent `ThemeProvider`, the same as CBE Circular Review.

## R10. Built-in defaults

- 24 general workplace and technology words (for example MEETING, PROJECT, NETWORK, DATABASE, CALENDAR) and 12 common technology acronym pairs (HR, IT, API, CRM, ERP, KPI, SLA, VPN, SSO, FAQ, ROI, UX), all in `components/defaults.ts`. They contain no company-specific content.

## R11. Version and branch

- Minor bump at PR time (1.2.0.0 → the next free minor). Work goes on `feature/<issue>-points-ledger-games` from `main`, through `/implement-spec`.
