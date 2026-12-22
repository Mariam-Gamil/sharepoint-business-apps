# Feature Specification: CBE Circular Review

**Feature Branch**: `feature/cbe-circular-review` (to be renamed `feature/<issue-number>-cbe-circular-review` once the GitHub issue exists)

**Created**: 2026-11-30

**Status**: Draft

**Input**: User description: "SPFx review web part for CBE regulation circulars: lets a reviewer see Central Bank of Egypt circulars stored in a document library, open one to read its AI-generated analysis, adjust the responsible teams, and approve or reject it. Stack follows this repo's pins (SPFx 1.21.1 with gulp, React 17, Fluent UI v8, PnPjs, Jest), not 'latest'."

## Context

This web part is step 4 (human review) of a larger cycle:

1. A separate worker collects public CBE circular PDFs.
2. It extracts their Arabic/English text, and an AI produces a structured analysis.
3. It uploads each PDF to a SharePoint document library, fills the metadata columns and sets the status to **Awaiting review**.
4. **This feature**: a reviewer reads the analysis, adjusts the responsible teams, and approves or rejects the circular.
5. The worker's review job reads items with status **Approved** or **Rejected**, emails each team in Final teams for approved items, and sets the status to **Emailed**.

The worker depends on the exact status values and columns this feature writes. The library already exists. This feature does not create or change any column.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Approve a circular for the right teams (Priority: P1)

A reviewer opens the review page, sees the circulars awaiting review (newest first), opens one, reads the title, summary, effective date, required actions, the AI's suggested teams, the reason and the confidence. The reviewer adjusts the final teams if needed, optionally adds a note, and approves. The circular is recorded as approved by that reviewer at that time, so the worker can notify the chosen teams.

**Why this priority**: Approval is the reason the web part exists. Without it, no team is ever notified about a new regulation.

**Independent Test**: With one circular in **Awaiting review**, open the page, open the circular, change the final teams, approve, and confirm the item now shows **Approved**, the chosen teams, the reviewer's name and the time.

**Acceptance Scenarios**:

1. **Given** a circular awaiting review, **When** the reviewer opens it, **Then** all analysis fields are shown read-only, the final teams checkboxes are pre-filled from the item's current final teams (or from the suggested teams when final teams is empty, DEC-02), and Approve and Reject are available.
2. **Given** the details are open, **When** the reviewer clears every team and presses Approve, **Then** a validation message says at least one team is required and nothing is saved.
3. **Given** at least one team is selected, **When** the reviewer presses Approve, **Then** a confirmation names the teams (for example "Approve and notify Compliance, IT?").
4. **Given** the reviewer confirms, **When** the save succeeds, **Then** the item's status is Approved, final teams and note are saved, reviewed-by is the current user, reviewed-at is the current time (UTC), the details close, a success message appears, and the list and counts refresh.
5. **Given** the save succeeds, **When** the item's version history is checked, **Then** only status, final teams, review note, reviewed-by and reviewed-at changed.

---

### User Story 2 - Reject a circular with a reason (Priority: P1)

A reviewer decides a circular does not need action, writes the reason in the review note, and rejects it. No team is notified.

**Why this priority**: Without rejection, irrelevant circulars stay in the queue and the reviewer cannot clear it.

**Independent Test**: Open a circular awaiting review, press Reject without a note (blocked), add a note, reject, and confirm the item shows **Rejected** with the note, the reviewer and the time, and its final teams are unchanged.

**Acceptance Scenarios**:

1. **Given** a circular awaiting review with an empty note, **When** the reviewer presses Reject, **Then** a validation message says a note (reason) is required and nothing is saved.
2. **Given** a note is entered, **When** the reviewer confirms the rejection, **Then** status is Rejected, the note, reviewed-by and reviewed-at are saved, and final teams are not changed even if the checkboxes were edited.

---

### User Story 3 - Two reviewers cannot overwrite each other (Priority: P1)

Two reviewers open the same circular. The first one decides. When the second one tries to decide, the save is refused, a message says "This circular was already reviewed by X", and the view refreshes to show the first decision.

**Why this priority**: An overwritten decision could notify the wrong teams or cancel a notification. This is a correctness requirement for the whole cycle.

**Independent Test**: Open the same circular in two browser tabs, approve it in the first, then try to approve or reject it in the second and confirm the conflict message and that the first decision is kept.

**Acceptance Scenarios**:

1. **Given** the item changed after the reviewer opened it, **When** the reviewer approves or rejects, **Then** nothing is written, the conflict message names who reviewed it, and the list refreshes.
2. **Given** the item changed only because the worker updated it (status still Awaiting review), **When** the reviewer saves, **Then** the save is also refused and the reviewer is told the circular changed and was reloaded, so the decision is made on the latest data.

---

### User Story 4 - Browse and find circulars by status (Priority: P2)

A reviewer or a read-only viewer switches between status tabs (Awaiting review by default, Approved, Rejected, Emailed, Needs manual review, Failed, All), sees how many circulars are in each, searches by title or summary text, and pages through the results.

**Why this priority**: Needed to work the queue and to look up past decisions, but approval (P1) can be tested with a single item without it.

**Independent Test**: With items in several statuses, switch tabs and confirm each shows only matching items with a correct count, newest first, and that search and paging work.

**Acceptance Scenarios**:

1. **Given** the page loads, **When** no tab was chosen, **Then** the Awaiting review tab is selected and shows only those items, newest processed first.
2. **Given** a tab is selected, **When** the reviewer types in the search box, **Then** only items whose title or summary contains the text are shown.
3. **Given** more items than the page size, **When** the reviewer moves to the next page, **Then** the next items are shown in the same order.
4. **Given** a circular has an Arabic title, **When** it is shown in the list or details, **Then** it reads right to left; English titles read left to right.
5. **Given** a circular has no title, **When** it is listed, **Then** the file name is shown instead.

---

### User Story 5 - Read-only users can view but not decide (Priority: P2)

A user without edit rights on the library opens the page and can browse and open circulars, but sees no Approve or Reject buttons and cannot edit teams or the note.

**Why this priority**: Keeps the UI honest about what the user can do. Real protection still comes from library permissions.

**Independent Test**: Sign in as a user with read-only access, open a circular awaiting review, and confirm the details are read-only.

**Acceptance Scenarios**:

1. **Given** the user cannot edit items in the library, **When** they open any circular, **Then** the details are read-only and no decision buttons are shown.
2. **Given** a circular is not awaiting review, **When** any user opens it, **Then** the details are read-only and show who reviewed it and when (if reviewed).

---

### Edge Cases

- Effective date is empty: show "Not stated".
- Required actions is empty: show "None stated"; one action per line otherwise, blank lines ignored.
- Source URL is missing or is not an `https://` URL: show no source link.
- A column value contains HTML or script: shown as plain text, never interpreted.
- The configured library does not exist: show "List <title> not found. Run the provisioning script." (wording from project rules) instead of the list.
- The library has more than 5,000 items: tabs, counts and paging still work.
- No items in the selected tab: show an empty message, for Awaiting review "No circulars awaiting review".
- The save fails for a reason other than a conflict (network, permission denied): the details stay open with the reviewer's edits and show an error; nothing is reported as saved.
- The user lost edit permission after the page loaded: the save is refused by SharePoint and the error is shown.
- Narrow screen: details open full-width (dialog-like) instead of a side panel.
- Status value not in the known list: item still appears under All.

## Requirements *(mandatory)*

### Functional Requirements

**Configuration**

- **FR-001**: Page authors MUST be able to set the site URL (optional, default the current site), the library title (default "CBE Regulations") and the page size (default 30).

**List view**

- **FR-002**: The web part MUST show status tabs: Awaiting review (default), Approved, Rejected, Emailed, Needs manual review, Failed, All, each with an item count.
- **FR-003**: The list MUST show for each circular: title (falls back to file name), effective date, suggested teams, final teams, confidence, status and processed at.
- **FR-004**: The list MUST be sorted by processed at, newest first.
- **FR-005**: Users MUST be able to search by text within the title and summary.
- **FR-006**: The list MUST be paged using the configured page size and MUST keep working when the library holds more than 5,000 items.
- **FR-007**: The list MUST show distinct loading, empty and error states.
- **FR-008**: Status and confidence MUST be shown with a text label, not color alone.

**Details**

- **FR-009**: Selecting a circular MUST open its details showing: title, summary, effective date ("Not stated" when empty), required actions as a bulleted list (one per line), suggested teams, reason, confidence, processed at, a link that opens the PDF in a new tab, and a "CBE source" link.
- **FR-010**: Every text block that may contain Arabic (title, summary, required actions, reason, review note) MUST set its reading direction from its content.
- **FR-011**: When the circular is awaiting review and the user can edit items, the details MUST allow editing final teams (six options: Credit, Finance, Legal, Compliance, Operations, IT, pre-filled from the item's final teams, or from the suggested teams when final teams is empty) and the review note, and MUST offer Approve and Reject.
- **FR-012**: In every other case the details MUST be read-only and MUST show who reviewed the circular and when, if set.

**Decisions**

- **FR-013**: Approve MUST require at least one final team and MUST write exactly: status = "Approved", final teams, review note, reviewed-by = current user, reviewed-at = now (UTC).
- **FR-014**: Reject MUST require a non-empty review note and MUST write exactly: status = "Rejected", review note, reviewed-by = current user, reviewed-at = now (UTC). It MUST NOT change final teams.
- **FR-015**: Both decisions MUST ask for confirmation first; the approve confirmation MUST name the selected teams.
- **FR-016**: A decision MUST only be saved if the item has not changed since the reviewer loaded it. If it changed, nothing is written, the reviewer sees "This circular was already reviewed by X" (or that the circular changed, if it was not reviewed), and the data refreshes.
- **FR-017**: The web part MUST NOT write any other column, and MUST NOT set the statuses Emailed, Failed or Needs manual review.
- **FR-018**: After a successful save the details MUST close, a success message MUST appear, and the list and counts MUST refresh.

**Security and permissions**

- **FR-019**: The web part MUST act only as the signed-in user, with no extra permissions, secrets or calls to services outside SharePoint.
- **FR-020**: The web part MUST hide decision controls for users who cannot edit items in the library. SharePoint permissions remain the real control.
- **FR-021**: All column values MUST be shown as plain text. External links MUST open in a new tab without giving the opened page access to the review page. The source link MUST only be shown for `https://` URLs.

**Accessibility and language**

- **FR-022**: All controls MUST be usable by keyboard, have labels, and focus MUST move into the details when they open and back to the selected row when they close.
- **FR-023**: UI text MUST be English and kept in the web part's string resources, so an Arabic UI can be added later.
- **FR-024**: The web part MUST follow the site theme.

### Key Entities

- **Circular**: one PDF file in the library and its metadata. Read-only to this feature: file name and link, document ID, title, summary, effective date, required actions, suggested teams, reason, confidence, source URL, file hash, processed at, failure reason. Written by this feature: status (only to Approved or Rejected), final teams (approve only), review note, reviewed-by, reviewed-at.
- **Review status**: Needs manual review, Awaiting review, Approved, Rejected, Emailed, Failed. Only Awaiting review → Approved and Awaiting review → Rejected are performed by this feature.
- **Team**: one of Credit, Finance, Legal, Compliance, Operations, IT.
- **Reviewer**: the signed-in user who made the decision.

### Column contract (from the worker; exact internal names)

| Internal name | Type | Use in this feature |
|---|---|---|
| FileLeafRef / FileRef | File name / server-relative URL | Show; link to open the PDF |
| DocumentId | Single line | Read only |
| RegTitle | Multiple lines, plain | Read only; direction from content |
| SummaryEn | Multiple lines, plain | Read only |
| EffectiveDate | Date only | Read only; may be empty |
| RequiredActionsEn | Multiple lines, plain | Read only; one action per line |
| SuggestedTeams | Choice, multi | Read only |
| FinalTeams | Choice, multi (Credit, Finance, Legal, Compliance, Operations, IT) | Written on approve |
| Reason | Multiple lines, plain | Read only |
| Confidence | Choice: High, Medium, Low | Read only; badge |
| ReviewStatus | Choice: Needs manual review, Awaiting review, Approved, Rejected, Emailed, Failed | Written: Approved or Rejected only |
| ReviewNote | Multiple lines, plain | Written |
| ReviewedBy | Person | Written: current user |
| ReviewedAt | Date and time | Written: now (UTC) |
| SourceUrl | Multiple lines, plain (URL as text) | Read only; "CBE source" link, https only |
| FileSha256, ProcessedAt, FailureReason | Text / date-time / text | Read only; ProcessedAt used for sorting |

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A reviewer can open a circular, adjust teams and approve it in under 1 minute.
- **SC-002**: 100% of decisions write only the five allowed columns, confirmed by version history in manual testing.
- **SC-003**: In a two-tab test, 0 decisions are overwritten: the second decision is refused every time.
- **SC-004**: The Awaiting review tab, counts and paging work on a library with more than 5,000 items, with the first page shown in under 3 seconds on the Dev site.
- **SC-005**: Read-only users see 0 decision controls.
- **SC-006**: Arabic titles and text read right to left in 100% of checked items.
- **SC-007**: No column content is ever rendered as markup (checked with a test item containing HTML).

## Assumptions

- The library and all columns above already exist on the Dev site, created by the worker's setup. This feature needs no new list or column.
- `ReviewStatus` and `ProcessedAt` are indexed by the worker's setup (needed to filter and sort above 5,000 items). The feature's check script only verifies the library, columns and both indexes and reports anything missing; it creates and changes nothing (owner decision DEC-03). The human runs it.
- If `FinalTeams` is empty on an Awaiting review circular, the checkboxes start ticked from `SuggestedTeams` (known teams only). Nothing is written until the reviewer approves (owner decision DEC-02).
- Text search runs over the circulars already loaded for the selected tab (title and summary are long-text columns that cannot be filtered on the server above 5,000 items). A search across all items in a very large tab is out of scope for v1 (owner decision DEC-01).
- Counts per tab come from status-filtered queries; the All count is the total item count.
- "Can edit items" is checked with the user's effective permissions on the library.
- Reviewers have Contribute on the library; other users have Read.
- The web part is deployed site-scoped or tenant-scoped with no API permission requests.
- Stack (user decision, overrides "latest" in the original prompt): this repo's pinned SharePoint Framework 1.21.1 toolchain with gulp, React 17, Fluent UI v8 and PnPjs, Jest 29 tests, and the repo ship build. Manual test steps use the Dev test page, not the hosted workbench.
- Deliverables include a README (prerequisites, local test against the Dev library, ship build, App Catalog upload, adding to a page, property pane) and a manual test script matching the user stories above.
