# Implementation Plan: CBE Circular Review

**Branch**: `feature/cbe-circular-review` (rename to `feature/<issue>-cbe-circular-review` when the issue exists) | **Date**: 2026-11-30 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/002-cbe-circular-review/spec.md`

## Summary

A new SPFx web part, **CBE Circular Review**, lists CBE circulars from an existing document library by review status, opens one in a Fluent UI v8 Panel with its AI analysis, and lets a reviewer with edit rights approve (with final teams) or reject (with a note). Decisions write only `ReviewStatus`, `FinalTeams` (approve only), `ReviewNote`, `ReviewedById` and `ReviewedAt`, using the item's ETag so a second reviewer can't overwrite the first. Business rules live in pure functions in `src/logic/cbeReview.ts`. All SharePoint access goes through a new `ReviewService` in `src/services/` behind an `IReviewService` interface. The library is not created or changed. A provisioning script only checks the columns and adds two indexes if they are missing.

## Technical Context

**Language/Version**: TypeScript 5.3 (SPFx 1.21.1 scaffold), React 17.0.1, Node 22 LTS

**Primary Dependencies**: SPFx 1.21.1 (gulp toolchain), `@fluentui/react` 8.x (already installed), `@pnp/sp` 4.x and `@pnp/logging` 4.x (already installed). No new packages.

**Storage**: Existing SharePoint document library (default title "CBE Regulations"), columns owned by the .NET worker. See [data-model.md](data-model.md).

**Testing**: Jest 29 + ts-jest, React Testing Library 12. Services mocked with `src/services/__mocks__/sp.ts`. Components tested with a fake `IReviewService`.

**Target Platform**: SharePoint Online modern pages (Dev test page), desktop and narrow screens.

**Project Type**: SPFx client-side web part inside the existing `spfx/` solution.

**Performance Goals**: First page of the Awaiting review tab in under 3 s on Dev (SC-004). Per-tab counts load in one batched request round.

**Constraints**: Library may exceed 5,000 items. Only indexed columns in `$filter`/`$orderby`. No elevated access, no Graph, no external calls. No `dangerouslySetInnerHTML`. Runs as the signed-in user.

**Scale/Scope**: One web part, 4 presentational components plus a container, 1 service, 1 logic module, 1 provisioning script (check plus indexes only). Expected library size: thousands of items over years, about 50 Awaiting review at a time.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

`.specify/memory/constitution.md` is still the unfilled template, so the gates come from the project's `CLAUDE.md`, which is the binding rule set for this repo.

| Gate (CLAUDE.md) | Status | How the design meets it |
|---|---|---|
| Stack pinned: SPFx 1.21.1/gulp, React 17.0.1, TS 5.3, Node 22, no upgrades | PASS | No new dependencies; Fluent v8 and PnPjs v4 already in `package.json`. |
| All SharePoint access via PnPjs in `src/services/`; one `getSP()` instance | PASS | `ReviewService` only. Other site via `Web([getSP().web, siteUrl])`, which reuses the same instance's behaviors (see research R1). |
| One service per library, title passed in constructor, no GUIDs/hardcoded URLs | PASS | `new ReviewService(libraryTitle, siteUrl?)` from property pane. |
| `.select()` + `.top()`, filter only on indexed columns, paginate >5,000, `.expand()` person | PASS | R2, R3. `ReviewStatus` and `ProcessedAt` indexed; `ReviewedBy/Title` expanded. |
| Business rules in pure functions in `src/logic/` | PASS | `src/logic/cbeReview.ts`, see [contracts/logic.md](contracts/logic.md). |
| Errors: service catches, logs without personal data, throws typed error; UI shows error | PASS | Reuses `toServiceError`; adds `Conflict` kind (R5). |
| Missing list: "List <title> not found. Run the provisioning script." | PASS | Existing `ListNotFound` path. |
| No runtime schema creation; provisioning script for any index/permission | PASS | `provisioning/cbe-circular-review/provision.ps1` checks the columns and adds two indexes only (R8). |
| Tests: service, logic (every allowed/blocked case), components (data/empty/error), ≥80% coverage | PASS | Planned in [quickstart.md](quickstart.md) and tasks. |
| Cycle spec in `docs/business-cycles/<cycle>.md` with internal names | PASS (planned) | Add `docs/business-cycles/cbe-circular-review.md` in the same PR, copied from the spec column contract. |
| Version bump (minor) in `package-solution.json` and `package.json` | PASS (planned) | Next minor over `main` at PR time. People Share (#7) also bumps to 1.2.0.0, so whichever merges second takes 1.3.0.0. |
| Accessibility: labels, keyboard, no color-only status | PASS | Text labels on badges, Fluent Panel focus trap, labelled checkboxes. |
| No hosted workbench in test steps | PASS | Quickstart uses the Dev test page. |

**Post-design re-check (after Phase 1)**: still PASS. The only addition is the `Conflict` error kind, which extends the existing `ServiceError` without changing its current behavior.

## Project Structure

### Documentation (this feature)

```text
specs/002-cbe-circular-review/
├── spec.md
├── plan.md              # this file
├── research.md          # Phase 0
├── data-model.md        # Phase 1
├── quickstart.md        # Phase 1
├── contracts/
│   ├── review-service.md
│   ├── logic.md
│   └── web-part.md
├── checklists/requirements.md
└── tasks.md             # /speckit-tasks (not created here)
```

### Source Code (repository root)

```text
docs/business-cycles/
└── cbe-circular-review.md                  # new: cycle spec with internal names

provisioning/cbe-circular-review/
├── provision.ps1                           # new: verify columns, add indexes if missing
└── README.md

spfx/
├── config/config.json                      # add bundle + localizedResources entry
├── config/package-solution.json            # minor version bump
├── package.json                            # minor version bump
└── src/
    ├── logic/
    │   ├── cbeReview.ts                    # pure rules
    │   └── cbeReview.test.ts
    ├── models/
    │   └── ICircular.ts                    # ICircular, ReviewStatus, Team, IReviewService, payload types
    ├── services/
    │   ├── ReviewService.ts
    │   ├── ReviewService.test.ts
    │   ├── ServiceError.ts                 # + 'Conflict' kind
    │   ├── sp.ts                           # + '@pnp/sp/security', '@pnp/sp/site-users/web', '@pnp/sp/batching' imports
    │   └── __mocks__/sp.ts                 # + getItemsByCAMLQuery/currentUser/batched helpers if needed
    └── webparts/cbeCircularReview/
        ├── CbeCircularReviewWebPart.ts
        ├── CbeCircularReviewWebPart.manifest.json
        ├── loc/en-us.js, loc/mystrings.d.ts
        └── components/
            ├── CbeCircularReview.tsx         # container: state, tabs, search, paging, panel open/close
            ├── CbeCircularReview.test.tsx
            ├── CircularList.tsx (+ .test.tsx)
            ├── CircularDetailsPanel.tsx (+ .test.tsx)
            ├── TeamPicker.tsx (+ .test.tsx)
            ├── StatusBadge.tsx               # status + confidence badges, text labels
            └── CbeCircularReview.module.scss
```

**Structure Decision**: Same layout as the Announcements web part: one web part folder under `src/webparts/`, shared `src/services`, `src/models`, `src/logic`, and a provisioning folder at repo root. Tests sit next to the source.

## Complexity Tracking

No gate violations. Nothing to justify.

## Open points carried from the spec (confirm in `/speckit-clarify` or at PR review)

1. Search covers loaded pages only (spec Assumptions).
2. Empty `FinalTeams` is not pre-filled from `SuggestedTeams`.
3. The provisioning script adds indexes on `ReviewStatus` and `ProcessedAt` when missing. That changes the worker-owned library, though only by adding indexes.
