# Contract: CBE Circular Review web part

## Manifest

- Alias `CbeCircularReviewWebPart`, `supportsThemeVariants: true`, one preconfigured entry: title "CBE Circular Review", group "Business apps" (the same group as the other web parts).
- No API permission requests in `package-solution.json`.

## Property pane (`ICbeCircularReviewWebPartProps`)

| Property | Label | Default | Validation |
|---|---|---|---|
| `siteUrl` | Site URL (optional) | empty = current site | Empty, or an absolute `https://` URL on the current tenant host |
| `libraryTitle` | Library title | `CBE Regulations` | Required, trimmed |
| `pageSize` | Items per page | `30` | Integer 5–100 |

The service is recreated only when `siteUrl` or `libraryTitle` changes (same pattern as `AnnouncementsWebPart`).

## Components (props are data plus callbacks; only the container talks to `IReviewService`)

| Component | Responsibility |
|---|---|
| `CbeCircularReview` | Owns state: tab, counts, cached pages, search text, selected item, messages. Loads `canEditItems` once. |
| `CircularList` | Pivot tabs with counts, SearchBox, DetailsList, Previous/Next, loading/empty/error. |
| `CircularDetailsPanel` | Read-only fields, TeamPicker, note, Approve/Reject, confirmation Dialog, validation, save error, reviewed-by/at for decided items. |
| `TeamPicker` | Six labelled checkboxes in fixed order, `disabled` when read-only. |
| `StatusBadge` | Status and confidence badges, always with a text label. |

## Strings

All UI text in `loc/en-us.js` + `mystrings.d.ts` (`CbeCircularReviewWebPartStrings`), including: tab names, column headers, "No circulars awaiting review", "Not stated", "None stated", "CBE source", "Open PDF", confirmation texts with `{0}` placeholders, validation messages, conflict messages, success messages.
