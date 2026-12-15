# Contract: PointsLedgerService

File: `src/services/PointsLedgerService.ts`. Implements `IPointsLedgerService` ([data-model.md](../data-model.md)).

```ts
new PointsLedgerService(listTitle: string, user: { email: string; loginName: string; displayName: string })
```

The user identity is passed in by the web part from `this.context.pageContext.user`. The service never reads global state for it.

## getSummary(localDate)

| Step | PnPjs call | Notes |
|---|---|---|
| 1 | `web.currentUser.select('Id')()` | Cached per instance. A failure clears the cache. |
| 2 | `web.lists.getByTitle(listTitle).items.select('Points','ActivityKey').filter('PlayerId eq <id>').orderBy('ID', true).top(5000)` | Read with the async page iterator until a page is shorter than 5,000. |
| 3 | `summarize(rows, userKey, localDate)` (logic) | Returns `{ total, today, awardedToday }`. |

- An empty result returns `{ total: 0, today: 0, awardedToday: false }`.
- Errors go through `toServiceError(error, 'PointsLedgerService', 'getSummary', listTitle)`, so 404 → `ListNotFound` and 401/403 → `AccessDenied`.

## recordPlay(play, knownAwarded)

1. `awardKey = buildAwardKey(userKey, play.awardType, play.localDate)`.
2. If `knownAwarded` is false, run the check `items.select('Id').filter("ActivityKey eq '<odataEscape(awardKey)>'").top(1)()`. A non-empty result means `knownAwarded = true`.
3. `activityDate = web.regionalSettings.timeZone.localTimeToUTC('<localDate>T00:00:00')`.
4. If it is not yet awarded, `items.add(buildRow(play, awardKey, play.points, activityDate))`:
   - success returns `{ outcome: 'awarded', points }`;
   - `isDuplicateKeyError(error)` leads to step 5 with reason `raceLost`;
   - any other error throws `toServiceError(..., 'recordPlay', ...)`.
5. Practice: `items.add(buildRow(play, buildPracticeKey(userKey, play.awardType, play.localDate, newPlayId()), 0, activityDate))` returns `{ outcome: 'practice', reason }`. Any error throws `toServiceError`.

## getTowerStackLeaderboard()

1. Read `items.select('Title','Activity','Details').filter("Activity eq 'Tower Stack'").orderBy('ID', true).top(5000)`.
2. Read pages until a page is shorter than 5,000; select the highest `Details.rawScore` and that row's `Title`. Ascending ID order keeps the earliest row for tied scores.
3. Return `undefined` when there are no Tower Stack rows. Malformed Tower Stack score details and SharePoint errors throw through `toServiceError`.

This is a read-only display using the existing all-items list read permission. `Activity` must be indexed; the provisioning script creates that index idempotently.

Row body (internal names): `{ Title, PlayerId, Source, Activity, Points, ActivityDate, ActivityKey, Details: JSON.stringify(details) }`.

### Logging

Only the service name, operation, list title and HTTP status are logged. The ActivityKey (which holds the email), the user id and the display name are never logged.

## Test checklist (`PointsLedgerService.test.ts`)

- getSummary: the `select`, `filter`, `orderBy` and `top` arguments; paging over 2 pages; mapping to the summary; empty result; 404 → ListNotFound; 403 → AccessDenied.
- getTowerStackLeaderboard: indexed Activity filter, selected columns, ordering and paging; highest-score/name mapping; empty result; malformed details; 404 → ListNotFound; 403 → AccessDenied.
- recordPlay:
  - award path: the check `filter` string with an escaped `'`, then the `add` body;
  - known awarded: no check, a practice add;
  - check finds a row: practice with `alreadyAwarded`;
  - duplicate on add: practice with `raceLost`;
  - other add error: throws and makes no second add;
  - practice add error: throws;
  - timezone call failure: throws.
- The log text holds no email.
