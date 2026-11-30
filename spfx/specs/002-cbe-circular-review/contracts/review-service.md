# Contract: IReviewService (`src/models/ICircular.ts`)

Components depend only on this interface, so tests use a fake. `ReviewService` implements it with PnPjs (`src/services/ReviewService.ts`).

```ts
interface IPageResult {
  items: ICircular[];
  hasNext: boolean;
  /** Fetches the next page. Undefined when hasNext is false. */
  next?: () => Promise<IPageResult>;
  /** True when the sort fell back to ID desc after throttling (research R2). */
  sortedByIdFallback: boolean;
}

interface IReviewService {
  /** First page of a tab, newest ProcessedAt first. */
  getPage(tab: StatusTab, pageSize: number): Promise<IPageResult>;
  /** Count per tab, including All. */
  getCounts(): Promise<Record<StatusTab, number>>;
  /** Fresh read of one item with its ETag (call when the details open). */
  getCircular(id: number): Promise<ICircular>;
  /** True if the current user can edit items in the library. */
  canEditItems(): Promise<boolean>;
  /** Writes ApprovePayload with If-Match: etag. */
  approve(id: number, etag: string, finalTeams: Team[], note: string): Promise<void>;
  /** Writes RejectPayload with If-Match: etag. */
  reject(id: number, etag: string, note: string): Promise<void>;
}
```

## Errors (all `ServiceError`)

| kind | When | UI |
|---|---|---|
| `ListNotFound` | 404 on the library | "List <title> not found. Run the provisioning script." |
| `AccessDenied` | 401/403 | "You do not have access to …" (save: details stay open) |
| `Conflict` (new) | 412 on update; carries `reviewedBy?: string`, `currentStatus?: string` | "This circular was already reviewed by X" or "This circular changed and was reloaded"; then refresh |
| `Unknown` | anything else | Generic error; details keep the reviewer's edits |

`approve` and `reject` call `validateApprove`/`validateReject` again before writing. If validation fails, they throw a `ValidationError` and send no request (defense in depth; the UI validates first).

## Queries (asserted in `ReviewService.test.ts`)

- Collection: `select(Id, FileLeafRef, FileRef, RegTitle, SummaryEn, EffectiveDate, SuggestedTeams, FinalTeams, Confidence, ReviewStatus, ProcessedAt, FieldValuesAsText/EffectiveDate, FieldValuesAsText/ProcessedAt)`, `expand(FieldValuesAsText)`, `filter("ReviewStatus eq 'Awaiting review'")` (omitted for All), `orderBy('ProcessedAt', false)`, `top(pageSize)`.
- Single item: the collection fields plus `DocumentId, RequiredActionsEn, Reason, ReviewNote, ReviewedAt, ReviewedBy/Title, SourceUrl, FieldValuesAsText/ReviewedAt`, `expand(ReviewedBy, FieldValuesAsText)`.
- Counts: `select('Id').filter(...).top(5000)` per status, batched; `select('ItemCount')` on the list for All.
- Status values in `$filter` come from the fixed enum only, never from user input. Search text is never sent to SharePoint.
