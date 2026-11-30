# Research: CBE Circular Review

No NEEDS CLARIFICATION remained in Technical Context. These are the technical decisions behind the plan. Items marked **Verify on Dev** must be confirmed against the real library during the implement-spec manual test stage. They are based on PnPjs v4 and SharePoint REST behavior, not on a test run.

## R1. Reading a library on another site without a second `spfi()`

- **Decision**: When the property pane has a site URL, use `Web([getSP().web, siteUrl])` from `@pnp/sp/webs`. Otherwise use `getSP().web`.
- **Rationale**: `Web([parent, url])` copies the parent's observers (SPFx auth, headers, logging), so there is still one configured instance, as CLAUDE.md requires. Only https URLs on the same tenant are accepted; anything else is a configuration error shown in the UI.
- **Alternatives**: `spfi(siteUrl).using(SPFx(ctx))` creates a second instance, which CLAUDE.md forbids.

## R2. Filtering, sorting and paging above 5,000 items

- **Decision**: Each tab query uses `filter("ReviewStatus eq '<value>'")` (the All tab has no filter), `orderBy('ProcessedAt', false)`, `top(pageSize)`, and pages forward with the PnPjs v4 async iterator over `items` (`for await (const page of items)`), which follows `odata.nextLink`. The container keeps the pages already fetched, so Previous needs no new request. Paging is Previous/Next with "Page n", not jump-to-page.
- **Rationale**: Both columns indexed means the filter and the sort use indexes, which is the supported way past the list view threshold. Skip tokens can only move forward, so random page access would mean reading every earlier page.
- **Risk**: if one status (for example Emailed) passes 5,000 items, filter plus sort on two different single-column indexes can still be throttled. **Mitigation**: on a throttling error (HTTP 500 with `SPQueryThrottledException`), retry once ordered by `ID` desc (always indexed, roughly the same order as ProcessedAt) and show a small "sorted by upload order" note. **Verify on Dev** if a large tab exists.
- **Alternatives**: `renderListDataAsStream` (more complex payload, same index rules); CAML (no gain).

## R3. Per-tab counts

- **Decision**: For each of the six statuses, page through `select('Id').filter(status).top(5000)` and add up the lengths. The All count comes from `list.select('ItemCount')()`. The first page of every status goes out in one `sp.batched()` call; only statuses with more than 5,000 items need more requests.
- **Rationale**: SharePoint list REST has no `$count`. Id-only pages are small. The Awaiting review count is the one that matters, and it stays small.
- **Alternatives**: Search API counts (index lag, so counts would be stale right after a decision); showing "5000+" (less exact for no real saving).

## R4. Writing a decision with optimistic concurrency

- **Decision**: When details open, re-read the item with `items.getById(id).select(...)()` and keep its `odata.etag`. On save, call `item.update(payload, etag)`. PnPjs sends `IF-MATCH: <etag>`. The payload holds only the five allowed columns:
  - `ReviewStatus`: `"Approved"` or `"Rejected"`
  - `FinalTeams`: plain string array, for example `["Compliance","IT"]` (approve only)
  - `ReviewNote`: string (empty string allowed on approve)
  - `ReviewedById`: number, from `getSP().web.currentUser.select('Id','Title')()`, cached once per session
  - `ReviewedAt`: `new Date().toISOString()` (UTC)
- **Rationale**: PnPjs v4 sends JSON light (`Accept: application/json`, no `odata=verbose`), so multi-choice values go as a plain array and the person field as `<Field>Id`. `validateUpdateListItem` cannot send `If-Match` and needs locale-formatted dates, so it was rejected for decisions.
- **Verify on Dev**: the plain array saves on FinalTeams; if the tenant answers 400, switch to `{ results: [...] }`. Version history shows only the five columns changed.
- **Alternatives**: `etag = "*"` (no concurrency); read-then-write check (race window).

## R5. Conflict handling

- **Decision**: HTTP 412 from `update` → the service re-reads the item (`ReviewStatus`, `ReviewedBy/Title`, `ReviewedAt`) and throws `ServiceError` with kind `Conflict` carrying `reviewedBy` (or undefined). UI message: "This circular was already reviewed by X" when status is no longer Awaiting review, otherwise "This circular changed and was reloaded". Then the list, counts and open item refresh.
- **Rationale**: Matches FR-016 and spec Story 3, scenario 2.

## R6. Permission check

- **Decision**: `list.currentUserHasPermissions(PermissionKind.EditListItems)` from `@pnp/sp/security`, once per load. `false` → decision controls hidden (FR-020). A 403 on save is still handled as `AccessDenied`.
- **Alternatives**: SPFx `pageContext.list.permissions` (only for the page's own list, not ours).

## R7. Dates and text display

- **Decision**: Select `FieldValuesAsText/EffectiveDate`, `FieldValuesAsText/ProcessedAt` and `FieldValuesAsText/ReviewedAt` (expand `FieldValuesAsText`) for display, so dates show in the site's time zone and format without an off-by-one on the date-only EffectiveDate. Sorting and logic use the raw ISO values.
- **Verify on Dev**: `FieldValuesAsText` expand works in the paged collection query. If not, read it only in the details re-read and format list dates with `toLocaleDateString` from the raw value.
- Every text block is rendered as React text with `dir="auto"`. `SourceUrl` is shown only if `new URL(value).protocol === 'https:'`. Links use `target="_blank" rel="noopener noreferrer"`.

## R8. Provisioning

- **Decision**: `provisioning/cbe-circular-review/provision.ps1` (from `_template`) with mandatory `-SiteUrl`, `-ClientId` and `-LibraryTitle` (default "CBE Regulations"). It checks that the library and every column in the contract exist and prints any that are missing, without creating them. It sets `Indexed = $true` on `ReviewStatus` and `ProcessedAt` only if not already indexed. It is idempotent and creates nothing else.
- **Rationale**: CLAUDE.md requires a script for any index change. The spec forbids column changes, and an index is not a column change. The human runs it.

## R9. Panel on narrow screens and theming

- **Decision**: Fluent v8 `Panel` with `PanelType.large`, or `PanelType.smallFluid` (full width) when the web part's width is under 640 px. The Panel traps focus. On dismiss, focus returns to the row's button. The manifest sets `supportsThemeVariants: true`. The web part reads the theme from `ThemeProvider` (SPFx `@microsoft/sp-component-base`) and wraps the tree in Fluent `ThemeProvider` so section backgrounds and dark themes apply.

## R10. List rendering

- **Decision**: Fluent v8 `Pivot` for tabs (each label "Awaiting review (12)"), `SearchBox`, `DetailsList` (`selectionMode none`, `onItemInvoked` and a title button per row for keyboard use), plus `MessageBar`, `Spinner` and `Dialog` for confirmation. Pills are a styled span with the team name as text.
