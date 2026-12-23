---

description: "Task list for Points Ledger and Mini Games"
---

# Tasks: Points Ledger and Mini Games

**Input**: Design documents from `specs/003-points-ledger-games/`

**Prerequisites**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md), [data-model.md](data-model.md), [contracts/](contracts/), [quickstart.md](quickstart.md)

**Tests**: Required. `CLAUDE.md` makes tests mandatory: every service, every `src/logic/` rule (each allowed and blocked case), and every component (data, empty, error). Write each test task first and confirm it fails before the matching implementation task.

**Organization**: Tasks are grouped by user story so each story can be built and tested on its own.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependency on an unfinished task)
- **[Story]**: The user story the task belongs to (US1–US4 from spec.md)

## Path Conventions

- SPFx code: `spfx/src/...` (commands run from `spfx/`)
- Provisioning: `provisioning/points-ledger/` at the repo root
- Business-cycle doc: `docs/business-cycles/points-ledger.md` at the repo root
- Tests sit next to the source as `*.test.ts(x)`

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Web part scaffold and shared test helpers.

- [X] T001 Create `spfx/src/webparts/miniGames/MiniGamesWebPart.manifest.json` as described under "Manifest" in contracts/web-part.md (new GUIDs, `supportsThemeVariants: true`, preconfigured defaults), and add the `mini-games-web-part` bundle and `MiniGamesWebPartStrings` localized resource to `spfx/config/config.json`
- [X] T002 [P] Create the localized strings in `spfx/src/webparts/miniGames/loc/en-us.js`, `spfx/src/webparts/miniGames/loc/mystrings.d.ts` and the Jest stub `spfx/src/webparts/miniGames/loc/__mocks__/strings.ts`. Include every user-visible text from the "Component tree and states" table in contracts/web-part.md and the property pane labels
- [X] T003 [P] Create the built-in content in `spfx/src/webparts/miniGames/components/defaults.ts`: 24 words and 12 acronym pairs (research R10). These are the fallbacks for data-model.md `Settings.words` and `Settings.pairs`
- [X] T004 [P] Add `import '@pnp/sp/regional-settings';` to `spfx/src/services/sp.ts` (research R3)
- [X] T005 [P] Extend `spfx/src/services/__mocks__/sp.ts` so the chain has an `add` jest.fn (resolving to `{ data: { Id } }`) and the `regionalSettings` and `timeZone` properties with a `localTimeToUTC` jest.fn. Update the usage comment. Existing tests must still pass (`npm test`)

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: The ledger contract (models, logic, list, service) and the web part shell. Every story depends on it.

**⚠️ CRITICAL**: No user story work can begin until this phase is complete.

- [X] T006 [P] Create `spfx/src/models/IPointsLedger.ts` with `GameId`, `Difficulty`, `IPointsSummary`, `IGameResult`, `IPlayToRecord`, `RecordOutcome` and `IPointsLedgerService`, exactly as in data-model.md "TypeScript models"
- [X] T007 [P] Write the failing tests `spfx/src/logic/pointsLedger.test.ts` for every function in the contracts/logic.md "pointsLedger.ts" table:
  - `localDateKey` around local midnight;
  - `userKey` fallback and errors;
  - `buildAwardKey` and `buildPracticeKey` against data-model.md `Points Ledger.ActivityKey` (key format);
  - `summarize` total, today, and `awardedToday`;
  - `isDuplicateKeyError` at status 400, 409 and 500, and its negatives;
  - `odataEscape`;
  - `pointsForGame`, including every example and the 0–10 clamp of data-model.md `Points Ledger.Points`;
  - `buildPlay` building data-model.md "Details JSON";
  - `eligibilityMessage`
- [X] T008 Implement `spfx/src/logic/pointsLedger.ts` so T007 passes: pure functions only, no PnPjs or React, rng and now passed in. Cite data-model.md `Points Ledger.ActivityKey`, `Points Ledger.Points`, `Points Ledger.Source`, `Points Ledger.Activity` and "Details JSON" in the doc comments
- [X] T009 [P] Write `docs/business-cycles/points-ledger.md` from `docs/business-cycles/_template.md`:
  - Purpose and Roles (Owners have Full Control; Members and Visitors have Points Contributor).
  - The Lists table with every column of data-model.md "List: Points Ledger": `Points Ledger.Title`, `.Player`, `.Source`, `.Activity`, `.Points`, `.ActivityDate`, `.ActivityKey`, `.Details`, with internal names, types, required and indexed.
  - The ActivityKey contract.
  - Validation rules: FR-011, FR-012, FR-026, FR-027.
  - Out of scope: Daily Check-in and cross-game leaderboards (Tower Stack's single high-score display is covered by FR-046).
  - Known limit: client-side scoring (research R5).
- [X] T010 [P] Write `provisioning/points-ledger/provision.ps1`, starting from `provisioning/_template/provision.ps1`:
  - Mandatory `-SiteUrl` and `-ClientId`.
  - Use `Ensure-List`, then `Ensure-Field` for data-model.md `Points Ledger.Player` (User), `.Source` (Choice: Mini Games, Daily Check-in), `.Activity` (Text), `.Points` (Number, min 0, 0 decimals), `.ActivityDate` (DateTime, date only), `.ActivityKey` (Text) and `.Details` (Note, plain text). All required except Details.
  - Add these helpers:
    - `Ensure-Index` on Player and Activity.
    - `Ensure-UniqueIndex` on ActivityKey (Indexed, then EnforceUniqueValues; a clear error on duplicates).
    - `Ensure-Choice` (additive).
    - `Ensure-RoleDefinition` "Points Contributor" (ViewListItems, AddListItems, OpenItems, ViewVersions, ViewPages, Open).
    - A list settings step: break inheritance once, keep Owners at Full Control, grant Points Contributor to the associated Members and Visitors groups, set WriteSecurity to 2 (ReadSecurity stays 1: SharePoint doesn't allow read-own with a unique column, see research R5), attachments off.
  - Every step checks first and prints "created" or "skipped" (research R5, R6).
- [X] T011 [P] Write `provisioning/points-ledger/README.md`: what the script creates, how to run it (Dev, then Test, then Prod, run by a human), a verify checklist (unique ActivityKey, edit-own setting, Points Contributor role, a member cannot edit or delete), and the permissions needed (Site Collection Admin)
- [X] T012 Write the failing tests `spfx/src/services/PointsLedgerService.test.ts` (`jest.mock('./sp')` before the imports, helpers from `jest.requireMock('./sp')`) covering the whole "Test checklist" in contracts/ledger-service.md:
  - the select, filter, orderBy and top arguments;
  - paging over 2 pages with `mockPages`;
  - an empty summary;
  - 404 → ListNotFound and 403 → AccessDenied;
  - the award path with the add body using the data-model.md `Points Ledger` internal names (`Title`, `PlayerId`, `Source`, `Activity`, `Points`, `ActivityDate`, `ActivityKey`, `Details`);
  - an escaped `'` in the key filter;
  - knownAwarded, alreadyAwarded and raceLost;
  - a non-duplicate add error with no second add;
  - practice add and timezone errors;
  - no email in the `Logger.write` text
- [X] T013 Implement `spfx/src/services/PointsLedgerService.ts` exactly as in contracts/ledger-service.md, so T012 passes:
  - the constructor takes `(listTitle, user)`;
  - a cached current user id;
  - a paged read like `ReviewService`;
  - all rules come from `src/logic/pointsLedger.ts`;
  - errors go through `toServiceError`, and a duplicate maps to `Conflict` internally;
  - `ActivityDate` is written per data-model.md `Points Ledger.ActivityDate` with `localTimeToUTC`
- [X] T014 Create `spfx/src/webparts/miniGames/MiniGamesWebPart.ts`:
  - `onInit` calls `getSP(this.context)` and consumes `ThemeProvider` (same as `CbeCircularReviewWebPart.ts`);
  - render creates `new PointsLedgerService(listTitle, pageContext.user)` and mounts `MiniGames`;
  - the "General" property pane group has the game dropdown (data-model.md `Settings.game`) and the list name (data-model.md `Settings.listTitle`, empty → "Points Ledger");
  - `onDispose` unmounts

**Checkpoint**: The ledger can be provisioned, the service reads and writes it under test, and the web part loads on the page.

---

## Phase 3: User Story 1 - Play a mini game and earn today's points (Priority: P1) 🎯 MVP

**Goal**: A user sees their total, today's points and eligibility, plays any of the three games with built-in content, and gets exactly one ledger row per finished game: an award (0–10) for the first game of the day, practice afterwards.

**Independent Test**: Quickstart scenarios 1–4. The first game awards points, the second is practice, a two-tab race yields one award, and the ledger has the matching rows.

### Tests for User Story 1 ⚠️ (write first, confirm they fail)

- [X] T015 [P] [US1] Write the failing tests `spfx/src/logic/wordScramble.test.ts` for `effectiveRoundSize`, `pickWords`, `scramble` (never equal to the word, rng injected), `isCorrect` and `roundReducer` (answer, skip, finish, no change after finish), per the contracts/logic.md "wordScramble.ts" table and the data-model.md `Word Scramble round.words` and `Word Scramble round.scrambled` rules
- [X] T016 [P] [US1] Write the failing tests `spfx/src/logic/towerStack.test.ts` for `speedFor`, `newGame`, `step` (bounce), `drop` (full, partial, none, tolerance) and `score`, per contracts/logic.md and data-model.md `Tower Stack.blocks`, `Tower Stack.moving` and `Tower Stack.speed`
- [X] T017 [P] [US1] Write the failing tests `spfx/src/logic/acronymMatch.test.ts` for `effectivePairCount`, `buildDeck` and every `matchReducer` transition in contracts/logic.md, per data-model.md `Acronym Match.cards` and `Acronym Match.moves`
- [X] T018 [P] [US1] Write the failing tests `spfx/src/webparts/miniGames/components/PointsSummary.test.tsx`: shows the total and today; the earn banner; the practice banner; zero values
- [X] T019 [P] [US1] Write the failing tests `spfx/src/webparts/miniGames/components/WordScramble.test.tsx`: plays a round with the keyboard (Enter submits), Skip, the final score, and `onFinished` called with the expected `IGameResult`; Play again resets (rng injected)
- [X] T020 [P] [US1] Write the failing tests `spfx/src/webparts/miniGames/components/TowerStack.test.tsx`: an injected frame scheduler and fake timers; drop by Space, Enter and the Drop button; the height is announced; game over calls `onFinished` with the raw score; Play again
- [X] T021 [P] [US1] Write the failing tests `spfx/src/webparts/miniGames/components/AcronymMatch.test.tsx`: flip by click and keyboard; match and mismatch with fake timers for `hideMismatch`; card aria-labels; finish calls `onFinished` with the moves
- [X] T022 [P] [US1] Write the failing tests `spfx/src/webparts/miniGames/components/MiniGames.test.tsx` with a fake `IPointsLedgerService`:
  - renders the summary data;
  - an empty summary (0/0);
  - the loading state with the game already playable;
  - the award flow ("You earned N points!" and a summary refresh);
  - the practice flows (`alreadyAwarded`, `raceLost`);
  - the saving state

### Implementation for User Story 1

- [X] T023 [P] [US1] Implement `spfx/src/logic/wordScramble.ts` (built-in words only for now) so T015 passes
- [X] T024 [P] [US1] Implement `spfx/src/logic/towerStack.ts` so T016 passes (research R8 speeds; units are a fraction of the width)
- [X] T025 [P] [US1] Implement `spfx/src/logic/acronymMatch.ts` (built-in pairs only for now) so T017 passes
- [X] T026 [P] [US1] Implement `spfx/src/webparts/miniGames/components/PointsSummary.tsx` so T018 passes (status in text, aria-live banner)
- [X] T027 [P] [US1] Implement `spfx/src/webparts/miniGames/components/WordScramble.tsx` so T019 passes (labelled TextField, Submit, Skip, progress "Word n of m", aria-live result)
- [X] T028 [P] [US1] Implement `spfx/src/webparts/miniGames/components/TowerStack.tsx` so T020 passes:
  - a focusable `role="application"` area with an aria-label;
  - requestAnimationFrame through an injectable scheduler, paused while `document.hidden`;
  - a Drop button;
  - the view scrolls as the tower grows
- [X] T029 [P] [US1] Implement `spfx/src/webparts/miniGames/components/AcronymMatch.tsx` so T021 passes (a grid of `<button>` cards with `aria-pressed` and position labels, arrow-key movement, an 800 ms `hideMismatch`, a moves and matched status line)
- [X] T030 [US1] Implement `spfx/src/webparts/miniGames/components/MiniGames.tsx` so T022 passes:
  - it loads `getSummary(localDateKey(now()))`;
  - it renders `PointsSummary` and the selected game;
  - on `onFinished` it builds the play with `buildPlay` and calls `recordPlay(play, summary.awardedToday)`;
  - it shows the outcome, then refreshes the summary;
  - it wraps everything in the Fluent `ThemeProvider` when a theme is given (depends on T023–T029)
- [X] T031 [US1] Create `spfx/src/webparts/miniGames/components/MiniGames.module.scss`: theme tokens only, a CSS grid that wraps from 320 px, visible focus outlines, Tower Stack stage sizing, Acronym Match card grid

**Checkpoint**: US1 works on the Dev test page with default settings (quickstart 1–4).

---

## Phase 4: User Story 2 - Page editor sets up a game (Priority: P1)

**Goal**: The property pane shows only the selected game's settings. Custom words and pairs are used when valid, and invalid or empty settings fall back to defaults.

**Independent Test**: Quickstart scenarios 5–6.

### Tests for User Story 2 ⚠️

- [X] T032 [P] [US2] Add failing `parseWords` tests to `spfx/src/logic/wordScramble.test.ts`: trim, upper-case, letters only, length 3–15, dedupe, fewer than 3 valid → defaults, per data-model.md `Settings.words`
- [X] T033 [P] [US2] Add failing `parsePairs` tests to `spfx/src/logic/acronymMatch.test.ts`: valid lines; a missing `|`, empty sides or lengths over the limit; duplicate acronyms; fewer than 2 valid → defaults, per data-model.md `Settings.pairs`
- [X] T034 [P] [US2] Write the failing tests `spfx/src/webparts/miniGames/webPartSettings.test.ts` for the validators and `effective*` functions of data-model.md `Settings.game`, `Settings.listTitle`, `Settings.wordsPerRound` (3–20, default 5), `Settings.difficulty` (default Normal) and `Settings.pairCount` (2–12, default 6, capped at the valid pairs), and for `visibleGroups(game)`

### Implementation for User Story 2

- [X] T035 [P] [US2] Implement `parseWords` in `spfx/src/logic/wordScramble.ts` so T032 passes, and use it in `pickWords` callers
- [X] T036 [P] [US2] Implement `parsePairs` in `spfx/src/logic/acronymMatch.ts` so T033 passes
- [X] T037 [US2] Implement `spfx/src/webparts/miniGames/webPartSettings.ts` (pure, same style as `cbeCircularReview/webPartSettings.ts`) so T034 passes
- [X] T038 [US2] Extend `getPropertyPaneConfiguration` in `spfx/src/webparts/miniGames/MiniGamesWebPart.ts`:
  - add the Word Scramble, Tower Stack and Acronym Match groups (data-model.md `Settings.words`, `Settings.wordsPerRound`, `Settings.difficulty`, `Settings.pairs`, `Settings.pairCount`);
  - show only the group for `visibleGroups(game)`;
  - validators warn but never block;
  - pass the effective settings to `MiniGames` and the game components;
  - refresh the pane when the game changes

**Checkpoint**: US1 and US2 both work. Settings changes show in the game without breaking it.

---

## Phase 5: User Story 3 - Points survive failures (Priority: P2)

**Goal**: A missing list, no permission or a network error never breaks the page, and the user is never told points were saved when they weren't.

**Independent Test**: Quickstart scenarios 7, 8 and 12.

### Tests for User Story 3 ⚠️

- [X] T039 [US3] Add failing error-state tests to `spfx/src/webparts/miniGames/components/MiniGames.test.tsx`:
  - a summary `ListNotFound` shows "List <title> not found. Run the provisioning script."
  - `AccessDenied` and `Unknown` show their messages;
  - the game stays playable while the summary fails;
  - a `recordPlay` rejection shows "Your points were not saved" with the score;
  - Play again still works after a save error;
  - no success text appears after a failure

### Implementation for User Story 3

- [X] T040 [US3] Implement the `summaryError` and `saveError` states in `spfx/src/webparts/miniGames/components/MiniGames.tsx` (a warning MessageBar, with text chosen from `ServiceError.kind`), and add any missing strings to `spfx/src/webparts/miniGames/loc/en-us.js` and `mystrings.d.ts`, so T039 passes

**Checkpoint**: Every failure path in the spec shows a friendly message, and the game keeps working.

---

## Phase 6: User Story 4 - Add a new points source later (Priority: P3)

**Goal**: Rows from other sources count in the totals without affecting the Mini Games award, and the docs explain how to add a source with no column changes.

**Independent Test**: Quickstart scenario 9.

### Tests for User Story 4 ⚠️

- [X] T041 [US4] Add failing cases to `spfx/src/logic/pointsLedger.test.ts`: a `Daily Check-in` row and an unknown-source row are included in `total` and, when the key date is today, in `today`; another source's award key for today does not set `awardedToday` for Mini Games; a row with a malformed key counts in `total` but not in `today` (data-model.md `Points Ledger.Source` and `Points Ledger.ActivityKey`)

### Implementation for User Story 4

- [X] T042 [US4] Adjust `summarize` in `spfx/src/logic/pointsLedger.ts` if T041 fails, keeping it free of any source-specific code except the award type passed in
- [X] T043 [P] [US4] Add an "Adding a points source" section to `docs/business-cycles/points-ledger.md` and `provisioning/points-ledger/README.md`: add the Source choice with `Ensure-Choice` in the script, follow the ActivityKey contract (data-model.md `Points Ledger.ActivityKey`), and reuse `PointsLedgerService` and `src/logic/pointsLedger.ts`

**Checkpoint**: All four stories work on their own.

---

## Phase 7: Polish & Cross-Cutting Concerns

- [X] T044 Bump the minor version over `main` at PR time in `spfx/config/package-solution.json` (`solution.version` and `features[].version`, 4-part) and `spfx/package.json` (3-part) (research R11)
- [X] T045 Run `npm run test:coverage` from `spfx/` and add tests until `src/services` and `src/logic` are at 80% or more
- [X] T046 Run the ship build `gulp clean && gulp bundle --ship && gulp package-solution --ship` from `spfx/`, and fix any lint or type errors in `spfx/src/webparts/miniGames/`
- [ ] T047 Check keyboard-only, touch and 320 px layouts and the theme switch for all three games against contracts/web-part.md "Accessibility and input", and fix any issues in `spfx/src/webparts/miniGames/components/`
- [ ] T048 Fill the PR's "How to test on the Dev test page" from quickstart.md section 3 and its "Provisioning" section (script `provisioning/points-ledger/provision.ps1`; run it first, then upload the package). The human runs the quickstart on Dev

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: no dependencies.
- **Foundational (Phase 2)**: depends on Setup and blocks every story. Order T006 → T007 → T008 → T012 → T013 → T014. T009–T011 can run alongside.
- **US1 (Phase 3)**: depends on Foundational.
- **US2 (Phase 4)**: depends on US1's logic files (T023, T025) and the web part shell (T014).
- **US3 (Phase 5)**: depends on the US1 container (T030).
- **US4 (Phase 6)**: depends on Foundational only. It can run in parallel with US1–US3.
- **Polish (Phase 7)**: after all the stories you want are done.

### Within Each Story

Write tests first and see them fail. Then: logic before components, components before the container, and the container before the web part wiring.

### Parallel Opportunities

- Setup: T002–T005 together, after T001.
- Foundational: T006, T007, T009, T010 and T011 together.
- US1: tests T015–T022 together, then implementations T023–T029 together, then T030 and T031.
- US2: T032–T034 together, then T035 and T036 together.
- US4 can run alongside US1–US3. T043 can run alongside T041 and T042.

---

## Parallel Example: User Story 1

```text
# Tests together:
T015 wordScramble.test.ts   T016 towerStack.test.ts   T017 acronymMatch.test.ts
T018 PointsSummary.test.tsx T019 WordScramble.test.tsx T020 TowerStack.test.tsx
T021 AcronymMatch.test.tsx  T022 MiniGames.test.tsx

# Logic and components together:
T023 wordScramble.ts  T024 towerStack.ts  T025 acronymMatch.ts
T026 PointsSummary.tsx  T027 WordScramble.tsx  T028 TowerStack.tsx  T029 AcronymMatch.tsx
```

## Phase 8: Tower Stack in 3D (change 2026-12-10)

**Purpose**: Draw Tower Stack with three.js (WebGL), add the Perfect drop and the speed curve (owner decisions 2026-12-10).

- [X] T049 Add `three@0.184.0` and `@types/three@0.184.1` (the last types release for TypeScript 5.3), exact versions, bundled from npm
- [X] T050 Move the rules to `spfx/src/logic/towerStack/engine.ts` (no three.js or DOM): Perfect snap within 0.02, speed curve +4%/block capped at 2×, `lastDrop` and `lastCut` (data-model.md Tower Stack); extend `engine.test.ts`
- [X] T051 [P] `components/towerStack/webgl.ts` (WebGL check) and `types.ts` (scene contract with no three.js import), with tests
- [X] T052 `components/towerStack/TowerScene.ts`: transparent WebGLRenderer, angled OrthographicCamera, palette with Lambert materials and ambient + directional light, falling cut pieces, eased or instant camera, pixel ratio ≤ 2, full dispose with forceContextLoss; tests with a mocked `three`
- [X] T053 Rewrite `components/TowerStack.tsx`: lazy `import()` of the scene, WebGL fallback, rAF with delta time, ResizeObserver, pause when hidden, clean-up on unmount, live region (height, Perfect, Game over), reduced motion; update its tests and MiniGames injection
- [X] T054 Update spec FR-023, research R8, data-model, contracts and plan

## Phase 9: BlueCloud portal look (design only, 2026-12-10)

**Purpose**: Restyle Mini Games to match the BlueCloud Employee Portal. No change to rules, scoring, data, list, permissions or API calls.

- [X] T055 `components/ui.tsx`: theme-based design tokens (`--mg-*` from the SharePoint theme, fixed yellow accent, one identity colour per game), 3D-style inline SVG icons (coin, flame, trophy, game tiles), count-up score, themed Fluent button and field styles; tests in `ui.test.tsx`
- [X] T056 Restyle `MiniGames.module.scss`: navy-to-blue hero with the game badge and name, glass reward chips (total, today) and earn/practice pill, elevated game stage, 3D letter tiles, 3D flip cards, sky backdrop and HUD for the 3D tower, result card, reward toast, reduced-motion fallbacks; no web font is downloaded
- [X] T057 Update markup only in `MiniGames.tsx`, `PointsSummary.tsx`, `WordScramble.tsx`, `AcronymMatch.tsx`, `TowerStack.tsx`; all existing tests pass unchanged
- [ ] T058 Visual check on the Dev test page (desktop, 375 px, a dark site theme)

---

## Implementation Strategy

### MVP First (User Story 1)

1. Phase 1 Setup, then Phase 2 Foundational (the human runs the provisioning script on Dev).
2. Phase 3 US1: all three games with built-in content and the daily award.
3. **Stop and validate** with quickstart scenarios 1–4 on the Dev test page.

### Incremental Delivery

1. US1 is the MVP.
2. US2 adds editor settings.
3. US3 hardens failure handling.
4. US4 adds the extensibility proof and docs.
5. Polish, then one PR (`CLAUDE.md`: one issue = one PR) through `/implement-spec`.

---

## Notes

- `CLAUDE.md` rules apply to every task:
  - no runtime schema creation;
  - PnPjs only in `src/services/`;
  - business rules only in `src/logic/`;
  - no personal data in logs;
  - Claude never runs the provisioning script.
- Run `npm test` and the ship build before every push.
