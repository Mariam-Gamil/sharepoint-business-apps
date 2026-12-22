---

description: "Task list for CBE Circular Review web part"
---

# Tasks: CBE Circular Review

**Input**: Design documents from `specs/002-cbe-circular-review/`

**Prerequisites**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md), [data-model.md](data-model.md), [contracts/](contracts/), [quickstart.md](quickstart.md)

**Tests**: Required. The feature description asks for Jest tests, and CLAUDE.md requires tests for every service, every `src/logic/` rule (each allowed and blocked case) and every component (data, empty and error states). Write each test first and confirm it fails before implementing.

**Organization**: Tasks are grouped by user story. Paths are relative to the repository root (the SPFx project is `spfx/`).

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependency on an unfinished task)
- **[Story]**: US1–US5 from spec.md

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Register the web part and the documents the repo rules require.

- [ ] T001 Create `docs/business-cycles/cbe-circular-review.md` from `docs/business-cycles/_template.md`. Copy the column contract (exact internal names), statuses, teams and the rules from spec.md, and link to `specs/002-cbe-circular-review/`.
- [ ] T002 [P] Scaffold the web part folder `spfx/src/webparts/cbeCircularReview/`: `CbeCircularReviewWebPart.manifest.json` (new GUID, alias `CbeCircularReviewWebPart`, `supportsThemeVariants: true`, title "CBE Circular Review", same group as the Announcements web part), `loc/en-us.js` and `loc/mystrings.d.ts` (interface `ICbeCircularReviewWebPartStrings`, module `CbeCircularReviewWebPartStrings`) with every UI string listed in contracts/web-part.md → Strings.
- [ ] T003 Register the bundle `cbe-circular-review-web-part` and the localized resource `CbeCircularReviewWebPartStrings` in `spfx/config/config.json` (depends on T002).
- [ ] T004 [P] Add the provisioning folder `provisioning/cbe-circular-review/` from `provisioning/_template/`: `provision.ps1` (mandatory `-SiteUrl`, `-ClientId`; `-LibraryTitle` default "CBE Regulations"; read-only: checks the library, every column in spec.md's column contract and the indexes on `ReviewStatus` and `ProcessedAt`, and prints OK or MISSING for each; creates and changes nothing, per DEC-03 in docs/business-cycles/cbe-circular-review.md) and `README.md` (what it does, how to run, verify checklist, permissions needed). Do not run it.

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Models, pure rules, service read path, container and a minimal Awaiting review list, so any story can open a circular.

**⚠️ CRITICAL**: No user story work can begin until this phase is complete.

- [ ] T005 [P] Create `spfx/src/models/ICircular.ts`: `ICircular` with every field of data-model.md → ICircular (id, etag, fileName, fileUrl, documentId, title, summary, effectiveDate, effectiveDateText, requiredActions, suggestedTeams, finalTeams, reason, confidence, status, reviewNote, reviewedBy, reviewedAt, sourceUrl, processedAt); `ReviewStatus`, `Team`, `StatusTab` as const arrays and union types with the exact values of data-model.md → Enumerations (ReviewStatus, Team, StatusTab); `ApprovePayload` and `RejectPayload` as in data-model.md → Write payloads; `IPageResult` and `IReviewService` as in contracts/review-service.md.
- [ ] T006 [P] Write failing tests `spfx/src/logic/cbeReview.test.ts` for the read-side rules: `parseRequiredActions` (CRLF/LF, blank lines, null), `safeSourceUrl` (https kept; http, javascript:, relative, malformed, empty rejected), `displayTitle` (fallback to file name for null/blank), `statusFilterForTab` (all six statuses, All → undefined, quote escaping), `canDecide` (Awaiting review + editor → true; every other status → false; no edit permission → false).
- [ ] T007 Implement those functions in `spfx/src/logic/cbeReview.ts` per contracts/logic.md, using data-model.md → ICircular.requiredActions, ICircular.sourceUrl, ICircular.title and data-model.md → State transitions for `canDecide` (depends on T005, T006).
- [ ] T008 [P] Extend `spfx/src/services/ServiceError.ts` with kind `Conflict` and optional `reviewedBy` and `currentStatus` fields, and a `ValidationError` class. Add cases to `spfx/src/services/ServiceError.test.ts` (create it if missing) checking that existing 404/401/403/other behavior is unchanged.
- [ ] T009 [P] Add `'@pnp/sp/security'`, `'@pnp/sp/site-users/web'` and `'@pnp/sp/batching'` side-effect imports to `spfx/src/services/sp.ts`. Extend `spfx/src/services/__mocks__/sp.ts` with what the new service calls (`currentUser`, `update`, `currentUserHasPermissions`, `batched`, async iteration over items, `getById`), keeping existing tests green.
- [ ] T010 Write failing tests `spfx/src/services/ReviewService.test.ts` for the read path: `getPage('Awaiting review', 30)` passes the exact select/expand/filter/orderBy/top arguments from contracts/review-service.md → Queries; `getPage('All')` sends no filter; mapping to `ICircular` (including null columns → defaults, `FieldValuesAsText` dates, `RegTitle` fallback); empty result; 404 → `ListNotFound`; `getCircular(id)` selects the single-item fields, expands `ReviewedBy`, returns `etag` from `odata.etag`; when `siteUrl` is set the web is opened via `Web([getSP().web, siteUrl])` (research R1).
- [ ] T011 Implement the read path of `spfx/src/services/ReviewService.ts` (`constructor(libraryTitle, siteUrl?)`, `getPage` with the async-iterator paging of research R2 and the ID-desc throttling fallback, `getCircular`, static `fields`/`detailFields`, `mapItem` using T007 helpers for data-model.md → ICircular.requiredActions, ICircular.sourceUrl, ICircular.title, ICircular.status), errors via `toServiceError` (depends on T005, T007–T010).
- [ ] T012 [P] Write failing component tests `spfx/src/webparts/cbeCircularReview/components/StatusBadge.test.tsx` and create `StatusBadge.tsx`: status and confidence badges always render their text label (FR-008); unknown values render as plain text.
- [ ] T013 [P] Write failing component tests `spfx/src/webparts/cbeCircularReview/components/CircularList.test.tsx` (renders rows with data, empty message "No circulars awaiting review", error MessageBar, loading Spinner, `dir="auto"` on titles, HTML-looking text shown literally, row activation by click and Enter calls `onOpen(id)`), then create `CircularList.tsx` with the DetailsList columns of FR-003 and team pills (no tabs, search or paging yet).
- [ ] T014 Create the container `spfx/src/webparts/cbeCircularReview/components/CbeCircularReview.tsx`, `ICbeCircularReviewProps.ts` and `CbeCircularReview.module.scss`: loads the Awaiting review first page from `IReviewService`, shows list states, keeps `selectedId`. Write `CbeCircularReview.test.tsx` with a fake `IReviewService` (data, empty, error, `ListNotFound` message) (depends on T011–T013).
- [ ] T015 Implement `spfx/src/webparts/cbeCircularReview/CbeCircularReviewWebPart.ts`: `getSP(this.context)` in `onInit`; property pane (`siteUrl`, `libraryTitle`, `pageSize`) with the validation in contracts/web-part.md; recreate `ReviewService` only when siteUrl or libraryTitle changes; theme via `ThemeProvider` service and Fluent `ThemeProvider` (research R9); render the container; unmount on dispose (depends on T014).

**Checkpoint**: The web part shows the Awaiting review list from the Dev library. `npm test` passes.

---

## Phase 3: User Story 1 - Approve a circular for the right teams (Priority: P1) 🎯 MVP

**Goal**: Open a circular, read the analysis, adjust final teams, approve with confirmation, and write exactly the approve payload.

**Independent Test**: With one Awaiting review circular, open it, change teams, approve, and see Approved with your name and the time. Version history shows only the five columns changed (quickstart steps 2–5).

### Tests for User Story 1 ⚠️

- [ ] T016 [P] [US1] Add failing tests to `spfx/src/logic/cbeReview.test.ts`: `initialTeams` (FinalTeams set → FinalTeams; FinalTeams empty → known SuggestedTeams in picker order; both empty → none; DEC-02); `validateApprove` (one team ok, several ok, empty → `NoTeam`, only unknown values → `NoTeam`); `buildApprovePayload` (exact key set of data-model.md → Write payloads/Approve; teams in data-model.md → Enumerations.Team order and de-duplicated; note trimmed; `ReviewedAt` is `now.toISOString()`); `approveConfirmationTeams` ("Compliance, IT").
- [ ] T017 [P] [US1] Add failing tests to `spfx/src/services/ReviewService.test.ts`: `approve` calls `getById(id).update(payload, etag)` with the T016 payload and the given ETag; `currentUser` is read once and cached; validation failure throws `ValidationError` and sends no update; 403 → `AccessDenied`.
- [ ] T018 [P] [US1] Write failing tests `spfx/src/webparts/cbeCircularReview/components/TeamPicker.test.tsx` (six labelled checkboxes in fixed order, pre-checked from value, onChange, disabled when read-only) and `CircularDetailsPanel.test.tsx` (all read-only fields shown with `dir="auto"`; "Not stated" and "None stated"; required actions as a list; PDF link and CBE source link with `target="_blank"` and `rel="noopener noreferrer"`; no source link for non-https; Approve with no team shows the validation message and does not call `onApprove`; confirmation text names the teams; save error keeps edits open).

### Implementation for User Story 1

- [ ] T019 [US1] Implement `initialTeams`, `validateApprove`, `buildApprovePayload` and `approveConfirmationTeams` in `spfx/src/logic/cbeReview.ts` per data-model.md → Validation rules and Write payloads (depends on T016).
- [ ] T020 [US1] Implement `approve(id, etag, finalTeams, note)` in `spfx/src/services/ReviewService.ts` (research R4): cached `web.currentUser.select('Id','Title')`, re-validate, `update(buildApprovePayload(...), etag)` (depends on T017, T019).
- [ ] T021 [P] [US1] Implement `spfx/src/webparts/cbeCircularReview/components/TeamPicker.tsx` (Fluent `Checkbox`, values from data-model.md → Enumerations.Team) (depends on T018).
- [ ] T022 [US1] Implement `spfx/src/webparts/cbeCircularReview/components/CircularDetailsPanel.tsx`: Fluent `Panel` (`PanelType.large`, `smallFluid` under 640 px), read-only fields, TeamPicker pre-filled by `initialTeams(finalTeams, suggestedTeams)` (data-model.md → ICircular.finalTeams, ICircular.suggestedTeams; DEC-02), ReviewNote `TextField`, Approve with validation and confirmation `Dialog`, saving state, save error MessageBar. Show decision controls only when `canDecide` is true (depends on T018, T019, T021).
- [ ] T023 [US1] Wire the details into `CbeCircularReview.tsx`: on row open call `getCircular(id)` (fresh ETag), pass `canEditItems` (temporarily true until US5), on approve call `service.approve`, then close the panel, show a success MessageBar, and reload the list. Extend `CbeCircularReview.test.tsx` with the approve happy path using the fake service (depends on T020, T022).

**Checkpoint**: Approve works end to end on the Dev test page (quickstart steps 2–5).

---

## Phase 4: User Story 2 - Reject a circular with a reason (Priority: P1)

**Goal**: Reject with a required note, without touching FinalTeams.

**Independent Test**: Reject with an empty note (blocked), then with a note. The item shows Rejected, and version history shows FinalTeams unchanged (quickstart step 6).

### Tests for User Story 2 ⚠️

- [ ] T024 [P] [US2] Add failing tests to `spfx/src/logic/cbeReview.test.ts`: `validateReject` (text ok; empty, spaces and newlines only → `NoNote`); `buildRejectPayload` (exact key set of data-model.md → Write payloads/Reject, no `FinalTeams` key even when teams were edited).
- [ ] T025 [P] [US2] Add failing tests to `spfx/src/services/ReviewService.test.ts` (`reject` calls `update` with the reject payload and ETag; blank note → `ValidationError`, no request) and to `CircularDetailsPanel.test.tsx` (Reject with an empty note shows the validation message; the confirmation appears; `onReject` gets the note only).

### Implementation for User Story 2

- [ ] T026 [US2] Implement `validateReject` and `buildRejectPayload` in `spfx/src/logic/cbeReview.ts` per data-model.md → Validation rules and Write payloads (depends on T024).
- [ ] T027 [US2] Implement `reject(id, etag, note)` in `spfx/src/services/ReviewService.ts` (depends on T025, T026).
- [ ] T028 [US2] Add the Reject button, validation and confirmation to `CircularDetailsPanel.tsx`, and the reject flow (close, success message, reload) to `CbeCircularReview.tsx`, with a container test (depends on T022, T023, T027).

**Checkpoint**: Approve and reject both work, each tested on its own.

---

## Phase 5: User Story 3 - Two reviewers cannot overwrite each other (Priority: P1)

**Goal**: An ETag mismatch never overwrites. The reviewer sees who decided, and the view refreshes.

**Independent Test**: Two tabs on one item. Approve in tab 1; approve or reject in tab 2 → conflict message, and the first decision is kept (quickstart step 7).

### Tests for User Story 3 ⚠️

- [ ] T029 [P] [US3] Add failing tests to `spfx/src/logic/cbeReview.test.ts` for `conflictMessageKind` (Approved, Rejected, Emailed, Failed → `AlreadyReviewed`; Awaiting review or undefined → `Changed`).
- [ ] T030 [P] [US3] Add failing tests to `spfx/src/services/ReviewService.test.ts`: HTTP 412 from `update` on approve and on reject → the item is re-read (`ReviewStatus`, `ReviewedBy/Title`) and `ServiceError` kind `Conflict` is thrown with `reviewedBy` and `currentStatus`; no second `update` call.
- [ ] T031 [P] [US3] Add a failing test to `CbeCircularReview.test.tsx`: the fake service rejects with `Conflict` → the message "This circular was already reviewed by X" (or "changed and was reloaded"), the list reloads, the open item is re-read, and the panel goes read-only.

### Implementation for User Story 3

- [ ] T032 [US3] Implement `conflictMessageKind` in `spfx/src/logic/cbeReview.ts` (depends on T029).
- [ ] T033 [US3] Handle 412 in `approve`/`reject` of `spfx/src/services/ReviewService.ts` per research R5 (depends on T030).
- [ ] T034 [US3] Handle `Conflict` in `CbeCircularReview.tsx` and `CircularDetailsPanel.tsx`, using the strings from T002 (depends on T031–T033).

**Checkpoint**: The two-tab test passes on Dev.

---

## Phase 6: User Story 4 - Browse and find circulars by status (Priority: P2)

**Goal**: Status tabs with counts, search over title and summary, and Previous/Next paging that works above 5,000 items.

**Independent Test**: Switch tabs, check counts and order, search, and page (quickstart step 1). An Arabic title reads right to left.

### Tests for User Story 4 ⚠️

- [ ] T035 [P] [US4] Add failing tests to `spfx/src/logic/cbeReview.test.ts` for `matchesSearch` (case-insensitive, title or summary, Arabic text, blank matches all).
- [ ] T036 [P] [US4] Add failing tests to `spfx/src/services/ReviewService.test.ts`: `getCounts` sends one batched `select('Id').filter(...).top(5000)` per status from data-model.md → Enumerations.ReviewStatus plus `select('ItemCount')` for All; it pages again only for a status with exactly 5,000 results; `getPage` returns `hasNext`/`next` from the iterator; the throttling error triggers one ID-desc retry with `sortedByIdFallback: true`.
- [ ] T037 [P] [US4] Add failing tests to `CircularList.test.tsx` and `CbeCircularReview.test.tsx`: seven tabs in data-model.md → Enumerations.StatusTab order with counts in their labels, Awaiting review selected by default, switching tabs loads that tab, search filters loaded rows, Previous uses cached pages without a new request, Next calls `next()`, the empty message for each tab, and the "sorted by upload order" note.

### Implementation for User Story 4

- [ ] T038 [US4] Implement `matchesSearch` in `spfx/src/logic/cbeReview.ts` (depends on T035).
- [ ] T039 [US4] Implement `getCounts` and finish paging/fallback in `spfx/src/services/ReviewService.ts` per research R2 and R3 (depends on T036).
- [ ] T040 [US4] Add Pivot tabs, SearchBox and Previous/Next to `CircularList.tsx`. Add tab/page cache/search state and count refresh after every decision to `CbeCircularReview.tsx` (depends on T037–T039).

**Checkpoint**: Browsing works on its own. Decisions still refresh the counts.

---

## Phase 7: User Story 5 - Read-only users can view but not decide (Priority: P2)

**Goal**: Users without edit rights see no decision controls. Decided items show who reviewed them and when.

**Independent Test**: As a Read user, open an Awaiting review item: it's read-only. Any decided item shows the reviewer and time (quickstart steps 5 and 8).

### Tests for User Story 5 ⚠️

- [ ] T041 [P] [US5] Add failing tests to `spfx/src/services/ReviewService.test.ts` for `canEditItems` (calls `currentUserHasPermissions(PermissionKind.EditListItems)` on the library; true/false; error → false and logged).
- [ ] T042 [P] [US5] Add failing tests to `CircularDetailsPanel.test.tsx` and `CbeCircularReview.test.tsx`: `canEditItems=false` → no Approve/Reject buttons and TeamPicker and note disabled; a decided item shows data-model.md → ICircular.reviewedBy and ICircular.reviewedAt; `canEditItems` is loaded once.

### Implementation for User Story 5

- [ ] T043 [US5] Implement `canEditItems` in `spfx/src/services/ReviewService.ts` per research R6 (depends on T041).
- [ ] T044 [US5] Load `canEditItems` once in `CbeCircularReview.tsx`, replacing the temporary `true` from T023. Show reviewed-by/at in the read-only panel (depends on T042, T043).

**Checkpoint**: All five stories work on their own.

---

## Phase 8: Polish & Cross-Cutting Concerns

- [ ] T045 [P] Accessibility pass on all components: focus moves into the panel on open and back to the row button on close, all controls are keyboard-reachable, labels on checkboxes, note and buttons, contrast on badges with the site theme (FR-022, FR-024). Add tests for the focus return.
- [ ] T046 [P] Security pass: grep the new code for `dangerouslySetInnerHTML` (must be none); every external link has `rel="noopener noreferrer"`; status values in `$filter` come only from the enum; no search text sent to SharePoint (FR-021).
- [ ] T047 Bump the version (minor over `main` at PR time) in `spfx/config/package-solution.json` (`solution.version` and `features[].version`) and `spfx/package.json`.
- [ ] T048 [P] Add a web part README section to `spfx/README.md` (or `spfx/src/webparts/cbeCircularReview/README.md`): prerequisites (Node 22), local test on the Dev test page, ship build, App Catalog upload, adding to a page, property pane, and the manual test script from quickstart.md.
- [ ] T049 Run `npm test`, `npm run test:coverage` (src/services and src/logic ≥ 80%) and `gulp clean && gulp bundle --ship && gulp package-solution --ship` from `spfx/`. All must pass.
- [ ] T050 Run the manual quickstart.md steps on the Dev test page (after the human runs the provisioning script). Record the five "Verify on Dev" items from research.md (FinalTeams array format, FieldValuesAsText in the paged query, throttling fallback, ETag conflict, version history) in the PR's How-to-test section.

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: none. T003 needs T002.
- **Foundational (Phase 2)**: needs Setup. Blocks every story.
- **US1 (Phase 3)**: needs Foundational.
- **US2 (Phase 4)**: needs Foundational. Shares `CircularDetailsPanel.tsx` and the container with US1, so in practice it comes after T022/T023.
- **US3 (Phase 5)**: needs the approve or reject path (US1 or US2).
- **US4 (Phase 6)**: needs only Foundational. Can run alongside US1–US3 except for edits to `CbeCircularReview.tsx` and `CircularList.tsx`.
- **US5 (Phase 7)**: needs US1's panel (T022).
- **Polish (Phase 8)**: after the chosen stories.

### Within Each Story

Tests first (and failing), then logic, then service, then components, then container wiring.

### Parallel Opportunities

- Setup: T002 and T004.
- Foundational: T005, T006, T008, T009 together; T012 and T013 together.
- Inside each story, every test task marked [P] runs together (they touch different files or separate `describe` blocks).
- US4's logic and service work (T035, T036, T038, T039) can run while US1–US3 are being built.

---

## Parallel Example: User Story 1

```text
Task: "T016 validateApprove / buildApprovePayload tests in spfx/src/logic/cbeReview.test.ts"
Task: "T017 approve() tests in spfx/src/services/ReviewService.test.ts"
Task: "T018 TeamPicker and CircularDetailsPanel tests in spfx/src/webparts/cbeCircularReview/components/"
```

---

## Implementation Strategy

### MVP First (User Story 1)

1. Phase 1 + Phase 2: the web part lists Awaiting review items from the Dev library.
2. Phase 3: approve end to end.
3. **Stop and check** quickstart steps 2–5 on the Dev test page.

### Incremental Delivery

US1 → US2 → US3 (all P1, needed before release, because the worker depends on correct, non-overwritten decisions) → US4 → US5 → Polish. All of it ships in one PR, per the repo rule "one issue = one PR".

## Notes

- Never write a column outside data-model.md → Write payloads, and never set Emailed, Failed or Needs manual review.
- No PnPjs or `fetch` in components; no list, column or index creation from web part code.
- Commit after each logical group with `feat(#<n>): ...` once the issue number exists.
