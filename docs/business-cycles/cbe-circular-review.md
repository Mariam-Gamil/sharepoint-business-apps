# CBE Circular Review

> Source: the feature prompt "SPFx review web part for CBE regulation circulars" (2026-11-30) and the Spec Kit design in [`spfx/specs/002-cbe-circular-review/`](../../spfx/specs/002-cbe-circular-review/spec.md). Where they differ, this file wins. The stack follows CLAUDE.md (SPFx 1.21.1, gulp, React 17, Fluent UI v8, PnPjs), not the prompt's "latest SPFx" (owner decision, 2026-11-30).

## Purpose
A reviewer reads the AI analysis of each Central Bank of Egypt (CBE) regulation circular, sets which teams are responsible, and approves or rejects it, so that the worker only emails the right teams about regulations that need action.

This web part is step 4 of the cycle:
1. A separate .NET worker collects public CBE circular PDFs.
2. The worker extracts their Arabic/English text, and an AI produces a structured analysis.
3. The worker uploads each PDF to a document library, fills the metadata columns and sets `ReviewStatus` = "Awaiting review".
4. **This web part**: human review. Approve or Reject.
5. The worker's review job reads Approved and Rejected items, emails each team in `FinalTeams` for approved items, and sets `ReviewStatus` = "Emailed" (or "Failed").

The worker depends on the exact columns and values this web part writes.

## Roles
| Role | SharePoint group | Can do |
|------|------------------|--------|
| Reviewer | A group with Contribute on the library (for example "CBE Reviewers") | View all circulars. Edit Final teams and Review note on an Awaiting review circular. Approve or reject it. |
| Viewer | Site Members / Visitors (Read on the library) | View all circulars and their details. Cannot decide. The web part hides the decision controls. |
| Page author | Site Owners | Add the web part to a page and set its properties. |
| Worker (system) | App identity, outside this web part | Creates items, sets Needs manual review, Awaiting review, Emailed and Failed. Owns every column. |

Access control comes from SharePoint library permissions. The web part checks the current user's edit permission on the library (`EditListItems`) only to hide controls; a Read user's save would be refused by SharePoint anyway.

## Lists
### CBE Regulations (document library)
Existing library created and filled by the worker. Title is configurable (default `CBE Regulations`). One file per circular (the PDF); the details are columns on the file's item. **The web part and its provisioning script never create, rename, delete or change a column.**

| Column | Internal name | Type | Required | Notes |
|--------|---------------|------|----------|-------|
| Name / URL | `FileLeafRef` / `FileRef` | File name / server-relative URL (built-in) | System | Shown; link opens the PDF in a new tab. |
| Document ID | `DocumentId` | Single line of text | Worker | Read only. |
| Title | `RegTitle` | Multiple lines, plain | Worker | Read only. Arabic or English, shown with `dir="auto"`. Falls back to the file name when empty. |
| Summary | `SummaryEn` | Multiple lines, plain | Worker | Read only. |
| Effective date | `EffectiveDate` | Date only | No | Read only. Empty → "Not stated". |
| Required actions | `RequiredActionsEn` | Multiple lines, plain | No | Read only. One action per line, shown as a bulleted list; blank lines ignored. Empty → "None stated". |
| Suggested teams | `SuggestedTeams` | Choice, multi | Worker | Read only. The AI's suggestion; never edited. |
| Final teams | `FinalTeams` | Choice, multi: Credit, Finance, Legal, Compliance, Operations, IT | No | **Written on Approve only.** Six checkboxes in this order, pre-filled from the item's current value, or from `SuggestedTeams` when it is empty (DEC-02). |
| Reason | `Reason` | Multiple lines, plain | Worker | Read only. Why the AI picked those teams. |
| Confidence | `Confidence` | Choice: High, Medium, Low | Worker | Read only. Badge with a text label. |
| Review status | `ReviewStatus` | Choice: Needs manual review, Awaiting review, Approved, Rejected, Emailed, Failed | Yes | **Written: Approved or Rejected only.** Filtered on, so it **must be indexed**. |
| Review note | `ReviewNote` | Multiple lines, plain | No | **Written.** Optional on Approve, required on Reject. |
| Reviewed by | `ReviewedBy` | Person | No | **Written** as `ReviewedById` = current user. Read with `.expand('ReviewedBy')` → `ReviewedBy/Title`. |
| Reviewed at | `ReviewedAt` | Date and time | No | **Written** = now, UTC. |
| Source URL | `SourceUrl` | Multiple lines, plain (URL as text) | No | Read only. Shown as "CBE source" link only if it starts with `https://`. |
| File hash | `FileSha256` | Single line of text | Worker | Not shown. |
| Processed at | `ProcessedAt` | Date and time | Worker | Read only. Sort key (newest first), so it **must be indexed**. |
| Failure reason | `FailureReason` | Single line of text | No | Not shown in v1. |

Indexes needed (5,000-item list view threshold): `ReviewStatus` and `ProcessedAt`. The worker's setup creates them (DEC-03). The check script `provisioning/cbe-circular-review/provision.ps1` verifies that the library, every column above and both indexes exist, and reports anything missing. It never creates or changes anything.

### Web part properties (CBE Circular Review web part)
| Property | Type | Required | Default | Notes |
|----------|------|----------|---------|-------|
| Site URL | Text | No | empty = current site | Absolute `https://` URL on the current tenant. |
| Library title | Text | Yes | `CBE Regulations` | |
| Items per page | Number | Yes | `30` | Whole number 5–100. |

## Status model
| Status | Next allowed | Who can move it | Side effects |
|--------|--------------|-----------------|--------------|
| Needs manual review | (worker only) | Worker | Shown read-only. |
| Awaiting review | Approved, Rejected | Reviewer, in this web part | Approve writes `ReviewStatus`, `FinalTeams`, `ReviewNote`, `ReviewedById`, `ReviewedAt`. Reject writes `ReviewStatus`, `ReviewNote`, `ReviewedById`, `ReviewedAt` (not `FinalTeams`). |
| Approved | Emailed, Failed | Worker | Worker emails each team in `FinalTeams`. Read-only in the web part, showing reviewer and time. |
| Rejected | (none) | n/a | Nobody is emailed. Read-only in the web part. |
| Emailed | (none) | n/a | Read-only. |
| Failed | (worker only) | Worker | Read-only. |

Rules that apply to every decision:
- The web part never writes any column other than the five above, and never sets Needs manual review, Emailed or Failed.
- A decision is saved only if the item has not changed since the reviewer opened it (ETag / If-Match). Otherwise nothing is written, the reviewer sees "This circular was already reviewed by X" (or "This circular changed and was reloaded" when it is still Awaiting review), and the data refreshes.
- Both decisions ask for confirmation first. The approve confirmation names the teams, for example "Approve and notify Compliance, IT?".

## Validation rules
- V-01: Approve requires at least one Final team. Message below the teams; nothing is saved.
- V-02: Reject requires a non-blank Review note (the reason). Message below the note; nothing is saved.
- V-03: Approve and Reject are offered only when the status is Awaiting review and the user can edit items in the library.
- V-04: `SourceUrl` is linked only when it is an `https://` URL; otherwise no link.
- V-05: All column values are shown as plain text, never as HTML. External links open in a new tab with `rel="noopener noreferrer"`.
- V-06: Property pane: Library title required; Items per page 5–100; Site URL empty or an `https://` URL on the current tenant.

## Notifications
None from the web part. The worker emails the teams after approval.

## Reports / views
- **List**: tabs Awaiting review (default), Approved, Rejected, Emailed, Needs manual review, Failed, All, each with a count. Columns: Title, Effective date, Suggested teams (pills), Final teams (pills), Confidence (badge), Status, Processed at. Newest `ProcessedAt` first. Text search on title and summary. Previous/Next paging with the configured page size. Loading, empty ("No circulars awaiting review") and error states. Missing library → "List <title> not found. Run the provisioning script."
- **Details**: Fluent UI Panel (large; full width under 640 px) with every read-only field, links to the PDF and CBE source, Final teams checkboxes, Review note, Approve and Reject. Read-only for any other status or for Read users, showing who reviewed and when.
- After a successful save: close the panel, show a success message, refresh the list and counts.

## Acceptance criteria
- [ ] The list shows only circulars from the configured library, defaulting to Awaiting review, newest first, with Arabic titles shown right to left.
- [ ] Approving writes ReviewStatus = Approved, FinalTeams (≥1 team), ReviewedBy, ReviewedAt and the optional ReviewNote. Version history shows no other column changed.
- [ ] Rejecting writes ReviewStatus = Rejected, ReviewNote, ReviewedBy and ReviewedAt, and leaves FinalTeams unchanged.
- [ ] Approve without a team and Reject without a note are blocked with a message.
- [ ] Two reviewers cannot overwrite each other's decision (two-tab test shows the conflict message).
- [ ] Read-only users can view but not decide.
- [ ] Tabs, counts and paging work on a library with more than 5,000 items.
- [ ] No secrets, no external calls, no HTML injection from column content.

## Out of scope
- Creating or changing the library or its columns (worker-owned).
- Sending emails or setting Emailed / Failed / Needs manual review.
- Editing any analysis column (title, summary, actions, suggested teams, reason, confidence).
- Arabic UI text (strings are in loc files so it can be added later).
- Showing `FailureReason` or `FileSha256`.

## Decisions
Owner answers, 2026-11-30:
- **DEC-01 Search scope**: the search box filters only the circulars already loaded for the selected tab (title and summary are long-text columns that SharePoint can't filter on the server above 5,000 items). No full-library search in v1.
- **DEC-02 Empty Final teams**: when an Awaiting review circular has an empty `FinalTeams`, the six checkboxes start ticked from `SuggestedTeams` (known team values only). When `FinalTeams` has values, they start from `FinalTeams`. Nothing is written until the reviewer approves.
- **DEC-03 Indexes**: the worker's setup owns the indexes on `ReviewStatus` and `ProcessedAt`. `provisioning/cbe-circular-review/provision.ps1` only checks that the library, the columns and both indexes exist and reports anything missing. It creates and changes nothing.

## Open questions
None
