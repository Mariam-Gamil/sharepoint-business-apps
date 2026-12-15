# Points Ledger and Mini Games

Issue: #10. Spec: `spfx/specs/003-points-ledger-games/spec.md`. Provisioning: `provisioning/points-ledger/provision.ps1`.

## Purpose

Employees earn points for short activities on SharePoint pages. Every points event is one row in a shared, append-only list, the **Points Ledger**. A user's total is the sum of their rows. The first source is the **Mini Games** web part: Word Scramble, Tower Stack and Acronym Match. Other web parts (Daily Check-in next) will write to the same list without changing its columns.

## Roles

| Role | SharePoint group | Can do |
|------|------------------|--------|
| Site owner | Associated Owners group | Full Control on the list: view, correct or remove any row, run provisioning. |
| Player | Associated Members and Visitors groups | **Points Contributor** on the list: add rows and view rows. Cannot edit or delete any row. Mini Games shows only their own totals; Tower Stack also shows the highest score and recorded display name from the shared ledger. |
| Page editor | Anyone who can edit the page | Adds the web part, chooses the game and its settings, and sets the list name. |

## Lists

### Points Ledger (title configurable, default "Points Ledger")

| Column | Internal name | Type | Required | Notes |
|--------|---------------|------|----------|-------|
| Title | `Title` | Single line of text (built in) | Yes | Player display name when the row was written. For reading only; never used in rules. |
| Player | `Player` | Person (users only) | Yes | **Indexed.** Totals filter on `PlayerId`. |
| Source | `Source` | Choice | Yes | `Mini Games`, `Daily Check-in` (reserved). New values are added by the provisioning script. |
| Activity | `Activity` | Single line of text | Yes | **Indexed.** Tower Stack high scores filter on this column. Values include `Word Scramble`, `Tower Stack`, `Acronym Match`; later `Daily Check-in`, `Streak Bonus`. |
| Points | `Points` | Number, 0 decimals, min 0 | Yes | 0–10 for Mini Games; 0 for practice. |
| ActivityDate | `ActivityDate` | Date only | Yes | The user's local date of the activity, written as midnight in the site timezone. |
| ActivityKey | `ActivityKey` | Single line of text (255) | Yes | **Indexed, unique values enforced.** See the key contract below. |
| Details | `Details` | Multiple lines, plain text | No | JSON: `v`, `game`, `rawScore`, `durationMs`, plus `wordsInRound`, `difficulty` or `pairs`, and `practiceReason` on practice rows. |

List settings:
- No versioning: rows are never edited.
- No attachments.
- Item-level permissions: "Create items and edit items that were created by the user". With no Edit permission, users can't edit even their own rows.
- Read access stays "Read all items". SharePoint doesn't allow "Read items that were created by the user" on a list that has a column with enforced unique values. The unique ActivityKey is the once-a-day guard, so it takes priority (decision 2026-12-10). Players who open the list directly can see other players' rows (name, points, game). Mini Games shows only the current user's totals; Tower Stack also shows the highest raw score and Title from Tower Stack rows.
- The list has its own permissions; it doesn't inherit them from the site.

### ActivityKey contract (all sources)

```text
<user>|<awardType>|<YYYY-MM-DD>[|<playId>]
```

- `<user>`: the user's email in lowercase. If there is no email, the login name in lowercase with `|` replaced by `_`.
- `<awardType>`: lowercase letters, digits and `-`. A once-a-day award uses the plain type, for example `minigames`. A row that is not an award uses `<awardType>-practice` plus a unique `<playId>`.
- `<YYYY-MM-DD>`: the user's local date. It always matches `ActivityDate`, and it is what "today" is read from.

Examples: `user@contoso.com|minigames|2026-03-14` (the award) and `user@contoso.com|minigames-practice|2026-03-14|9f2c41a07b3e` (practice).

## Status model

There is no status. Rows are append-only: the web parts only add rows and never edit or delete them.

## Validation rules

| Rule | Function (`spfx/src/logic/`) |
|------|------------------------------|
| "Today" is the user's device-local date (FR-010). | `localDateKey` |
| Once-a-day award: before adding, check for a row with the award key. The unique ActivityKey rejects a second add, for example from a second tab (FR-011). | `buildAwardKey`, `isDuplicateKeyError` |
| Rows that are not awards get a unique practice key (FR-012). | `buildPracticeKey` |
| Mini Games: one award per user per day across all three games. The first finished game earns points and later games are 0-point practice (FR-026). A first game with 0 points still uses the day's award. | `summarize`, `eligibilityMessage` |
| Points per game, 0–10 (FR-027): Word Scramble = round(10 × correct ÷ words in the round). Tower Stack = blocks stacked ÷ 3 (Easy), ÷ 2 (Normal) or ÷ 1 (Hard), rounded down, max 10. Acronym Match = 10 − (moves − pairs), min 1. | `pointsForGame` |
| Total = the sum of Points over all of the user's rows; today = the sum over rows with today's key date (FR-005, FR-006). | `summarize` |
| If saving fails, the game keeps working and the user is told the points weren't saved (FR-014). | `MiniGames` component |

## Notifications

None.

## Reports / views

None in this version. Site owners can use the list's default view, filtered by Player or Source.

## Acceptance criteria

- [ ] The first finished game of the day adds one row with 0–10 points and the award key. Later games that day add 0-point practice rows.
- [ ] Two tabs finishing at the same time give exactly one award row.
- [ ] The total and today's points match the user's rows, including rows from other sources.
- [ ] A missing list shows "List <title> not found. Run the provisioning script." and the game can still be played.
- [ ] A member cannot edit or delete any row.
- [ ] The web part shows only the current user's totals; Tower Stack shows only its highest raw score and recorded display name.
- [ ] Every game can be played with the keyboard only and with touch.

## Adding a points source

1. Add the new Source value with `Ensure-Choice` in `provisioning/points-ledger/provision.ps1`. This is an additive change: no new columns and no changes to existing ones.
2. Pick a new award type, for example `daily-checkin`, and follow the ActivityKey contract above.
3. Reuse `PointsLedgerService` (`spfx/src/services/`) and `spfx/src/logic/pointsLedger.ts`. Pass your award type to `summarize` for your own once-a-day check. The total and today's points already include every source.

## Known limits

Rows are visible to everyone with access to the list (see List settings above). Don't put anything in Details that players shouldn't see.

Points are calculated in the browser. A user with technical skills could post a row with any Points value through the REST API. `Details` keeps the raw score so this can be audited. Server-side scoring (a flow or Azure Function) is out of scope.

## Out of scope

- The Daily Check-in web part (check-ins, streaks, Streak Bonus): separate spec.
- Cross-game leaderboards, rewards, spending points, reports. Tower Stack's single high-score display is defined by the game requirements.

## Open questions

None.
