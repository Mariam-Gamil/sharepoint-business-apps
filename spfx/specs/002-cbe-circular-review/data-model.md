# Data Model: CBE Circular Review

Source of truth for column internal names: [spec.md → Column contract](spec.md#column-contract-from-the-worker-exact-internal-names). The library is owned by the worker; this feature creates no column.

## ICircular (view model, `src/models/ICircular.ts`)

| Field | From column | Type | Notes |
|---|---|---|---|
| id | `Id` | number | |
| etag | `odata.etag` | string | Only set on the details re-read; used for `If-Match` |
| fileName | `FileLeafRef` | string | |
| fileUrl | `FileRef` | string | Server-relative; opened in a new tab |
| documentId | `DocumentId` | string | |
| title | `RegTitle` | string | Falls back to `fileName` when empty |
| summary | `SummaryEn` | string | |
| effectiveDate | `EffectiveDate` | string \| undefined | Raw ISO |
| effectiveDateText | `FieldValuesAsText/EffectiveDate` | string | Empty → "Not stated" in UI |
| requiredActions | `RequiredActionsEn` | string[] | `parseRequiredActions` (split lines, trim, drop blanks) |
| suggestedTeams | `SuggestedTeams` | Team[] | Unknown values kept as text |
| finalTeams | `FinalTeams` | Team[] | Picker starts from this, or from suggestedTeams when empty (`initialTeams`, DEC-02) |
| reason | `Reason` | string | |
| confidence | `Confidence` | `'High' \| 'Medium' \| 'Low' \| ''` | |
| status | `ReviewStatus` | ReviewStatus \| string | Unknown values appear only under All |
| reviewNote | `ReviewNote` | string | |
| reviewedBy | `ReviewedBy/Title` (expand) | string \| undefined | |
| reviewedAt | `ReviewedAt` (+ `FieldValuesAsText`) | string \| undefined | |
| sourceUrl | `SourceUrl` | string \| undefined | `safeSourceUrl`: https only, else undefined |
| processedAt | `ProcessedAt` (+ `FieldValuesAsText`) | string \| undefined | Sort key |

`FileSha256` and `FailureReason` are not shown in the spec's details list, so they are not selected. `FailureReason` may be shown read-only for Failed items if the reviewer asks; for now it is out of scope.

## Enumerations

- **ReviewStatus**: `Needs manual review`, `Awaiting review`, `Approved`, `Rejected`, `Emailed`, `Failed` (exact strings).
- **Team**: `Credit`, `Finance`, `Legal`, `Compliance`, `Operations`, `IT` (exact strings, this order in the picker).
- **StatusTab**: the six statuses plus `All`. Default `Awaiting review`.

## State transitions (this feature only)

```text
Awaiting review ──approve──▶ Approved   (worker later: Approved ─▶ Emailed | Failed)
Awaiting review ──reject───▶ Rejected
any other status: no transition from the web part
```

Guard: `canDecide(status, canEditItems)` is true only for `Awaiting review` with edit permission.

## Validation rules

| Rule | Function | Blocks when |
|---|---|---|
| Approve needs a team | `validateApprove(finalTeams)` | `finalTeams` empty after removing unknown values |
| Reject needs a reason | `validateReject(note)` | `note.trim()` empty |
| Only Awaiting review can be decided | `canDecide` | status ≠ `Awaiting review` or no edit permission |

## Write payloads (exactly these keys)

| Decision | ReviewStatus | FinalTeams | ReviewNote | ReviewedById | ReviewedAt |
|---|---|---|---|---|---|
| Approve | `"Approved"` | selected teams (array, picker order) | note (trimmed, may be empty) | current user Id | now, ISO UTC |
| Reject | `"Rejected"` | *not sent* | note (trimmed, required) | current user Id | now, ISO UTC |

Built by `buildApprovePayload` / `buildRejectPayload`. Tests assert the key set exactly.
