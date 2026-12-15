# Implementation Plan: Points Ledger and Mini Games

**Branch**: `feature/<issue>-points-ledger-games` (create from `main` when the GitHub issue exists; speckit id `003-points-ledger-games`) | **Date**: 2026-12-10 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/003-points-ledger-games/spec.md`

## Summary

A shared, append-only SharePoint list **Points Ledger** stores every points event. A PnP PowerShell provisioning script creates it, along with its columns, indexes on `Player` and `Activity`, a unique index on `ActivityKey`, and a custom "add-only" permission level. A new SPFx web part, **Mini Games**, shows one of three games (Word Scramble, Tower Stack, Acronym Match), chosen in the property pane with settings for that game only. It shows the current user's total and today's points; Tower Stack also reads and displays the highest raw score and recorded player name. When a game ends it writes exactly one ledger row. The first finished game of the day earns 0–10 points (scaled per game). Later games are 0-point practice rows. The once-a-day rule uses a pre-check on `ActivityKey`, and the list's unique-value constraint catches races between two tabs. Game rules, scoring and key building are pure functions in `src/logic/`. All list access goes through a new `PointsLedgerService`. Future sources (Daily Check-in next) reuse the same service and list.

## Technical Context

**Language/Version**: TypeScript 5.3 (SPFx 1.21.1 scaffold), React 17.0.1, Node 22 LTS

**Primary Dependencies**: SPFx 1.21.1 (gulp toolchain), `@fluentui/react` 8.x, `@pnp/sp` 4.x and `@pnp/logging` 4.x. All are already installed. No new packages, and no game or animation libraries.

**Storage**: New SharePoint list "Points Ledger" (title configurable), created by `provisioning/points-ledger/provision.ps1`. See [data-model.md](data-model.md).

**Testing**: Jest 29 + ts-jest, React Testing Library 12. The service is tested with `src/services/__mocks__/sp.ts`, which gets `add` and `regionalSettings.timeZone.localTimeToUTC` helpers. Game logic is tested as pure functions with an injected random source. Components are tested against a fake `IPointsLedgerService`.

**Target Platform**: SharePoint Online modern pages (Dev test page), desktop and mobile widths, mouse, touch and keyboard.

**Project Type**: An SPFx client-side web part in the existing `spfx/` solution, plus a provisioning script.

**Performance Goals**: Totals show within 3 s for a user with up to 1,000 rows (SC-004). Tower Stack animates smoothly (three.js WebGL, requestAnimationFrame with delta time, pixel ratio ≤ 2); three.js is a lazy chunk loaded only by Tower Stack. A game-end save takes at most 3 requests: key check, timezone conversion and add.

**Constraints**: The list can pass 5,000 items. Filter only on indexed columns (`Player`, `Activity`, `ActivityKey`) and page reads. No runtime schema creation. No elevated access, no Graph, no external calls (FR-042). Runs as the signed-in user. No hardcoded emails: the user comes from `pageContext`.

**Scale/Scope**: 1 web part, 3 games, 1 service, 4 logic modules, 1 provisioning script, 1 business-cycle doc. Expected volume: a few hundred users, about 1–5 rows per user per day.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

`.specify/memory/constitution.md` is still the unfilled template, so the gates come from `CLAUDE.md`.

| Gate (CLAUDE.md) | Status | How the design meets it |
|---|---|---|
| Stack pinned (SPFx 1.21.1/gulp, React 17.0.1, TS 5.3, Node 22), no upgrades, no `--force` | PASS | No new dependencies. |
| SharePoint access only via PnPjs in `src/services/`, one `getSP()` instance | PASS | `PointsLedgerService` only. Components get an `IPointsLedgerService`. |
| One service per list, title passed in the constructor, no GUIDs or hardcoded URLs | PASS | `new PointsLedgerService(listTitle)`. The title comes from the property pane (default "Points Ledger"). |
| `.select()` + `.top()`, filter on indexed columns, paginate >5,000 | PASS | R2: `PlayerId` filter (indexed), paged with `top(5000)`. Key check: `ActivityKey` filter (unique index), `top(1)`. |
| Business rules in pure functions in `src/logic/`, values passed in | PASS | `pointsLedger.ts`, `wordScramble.ts`, `towerStack/engine.ts`, `acronymMatch.ts`. See [contracts/logic.md](contracts/logic.md). |
| Errors caught, logged without personal data, typed; UI shows an error state | PASS | Reuses `toServiceError`. Duplicate key maps to the existing `Conflict` kind (R4). Keys contain email addresses and are never logged. |
| Missing list shows "List <title> not found. Run the provisioning script." | PASS | Existing `ListNotFound` path. Spec FR-004 (Q1 = A). |
| No runtime schema creation; provisioning script with idempotent, additive helpers | PASS | `provisioning/points-ledger/provision.ps1` from `_template`, plus `Ensure-RoleDefinition` and unique-index handling (R6). |
| Permissions enforced by SharePoint, not the UI | PASS | Custom "Points Contributor" level (add + view, no edit or delete) and item-level read/write security (R5). |
| Tests: service, every logic rule (allowed and blocked), components (data, empty, error), ≥80% coverage | PASS (planned) | See [quickstart.md](quickstart.md). |
| `docs/business-cycles/<cycle>.md` with internal names, matching the script | PASS (planned) | New `docs/business-cycles/points-ledger.md` in the same PR. |
| Minor version bump in `package-solution.json` (4-part) and `package.json` (3-part) | PASS (planned) | Next minor over `main` at PR time (main is 1.2.0.0; People Share #7 may take 1.3.0.0 first). |
| Accessibility: labels, keyboard, no color-only status | PASS | R8: every game playable by keyboard, aria-live status, text for practice and earned states. |
| No hosted workbench in test steps | PASS | The quickstart uses the Dev test page. |

**Post-design re-check (after Phase 1)**: still PASS. The `__mocks__/sp.ts` helper grows (an `add` method, a regional-settings chain). This is additive, and existing tests are not affected.

## Project Structure

### Documentation (this feature)

```text
specs/003-points-ledger-games/
├── spec.md
├── plan.md              # this file
├── research.md          # Phase 0
├── data-model.md        # Phase 1
├── quickstart.md        # Phase 1
├── contracts/
│   ├── ledger-service.md
│   ├── logic.md
│   └── web-part.md
├── checklists/requirements.md
└── tasks.md             # /speckit-tasks (not created here)
```

### Source Code (repository root)

```text
docs/business-cycles/
└── points-ledger.md                        # new: ledger columns, key format, rules, permissions

provisioning/points-ledger/
├── provision.ps1                           # new: list, columns, indexes, unique key, permission level
└── README.md

spfx/
├── config/config.json                      # + miniGames bundle and localizedResources
├── config/package-solution.json            # minor bump
├── package.json                            # minor bump
└── src/
    ├── logic/
    │   ├── pointsLedger.ts (+ .test.ts)    # keys, local date, totals, award decision, points scaling
    │   ├── wordScramble.ts (+ .test.ts)    # parse settings, pick words, scramble, check answer, score
    │   ├── towerStack/engine.ts (+ .test.ts) # speeds + speed curve, drop/cut/perfect, game over, score
    │   └── acronymMatch.ts (+ .test.ts)    # parse pairs, build deck, flip/match state machine, score
    ├── models/
    │   └── IPointsLedger.ts                # ILedgerEntry, IPointsSummary, IPlayResult, IPointsLedgerService
    ├── services/
    │   ├── PointsLedgerService.ts (+ .test.ts)
    │   ├── sp.ts                           # + '@pnp/sp/regional-settings' import
    │   └── __mocks__/sp.ts                 # + add(), regionalSettings.timeZone.localTimeToUTC
    └── webparts/miniGames/
        ├── MiniGamesWebPart.ts             # property pane (game dropdown + game-specific fields), theme
        ├── MiniGamesWebPart.manifest.json
        ├── webPartSettings.ts (+ .test.ts) # validation and effective settings with defaults
        ├── loc/en-us.js, loc/mystrings.d.ts, loc/__mocks__/strings.ts
        └── components/
            ├── MiniGames.tsx (+ .test.tsx)          # container: summary, eligibility message, save on game end
            ├── PointsSummary.tsx (+ .test.tsx)      # total, today, earn/practice banner
            ├── WordScramble.tsx (+ .test.tsx)
            ├── TowerStack.tsx (+ .test.tsx)
            ├── AcronymMatch.tsx (+ .test.tsx)
            ├── defaults.ts                          # built-in word list (≥20) and acronym pairs (≥10)
            └── MiniGames.module.scss
```

**Structure Decision**: The same layout as Announcements and CBE Circular Review: one web part folder under `src/webparts/`, with shared `src/services`, `src/models` and `src/logic`, and a provisioning folder at the repo root. The ledger service and `pointsLedger.ts` logic do not depend on any game, so the Daily Check-in web part can reuse them unchanged.

## Complexity Tracking

No gate violations. Nothing to justify.
