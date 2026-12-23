# Data Model: Points Ledger and Mini Games

## List: Points Ledger (title configurable, default "Points Ledger")

Created only by `provisioning/points-ledger/provision.ps1`. The internal names below go into `docs/business-cycles/points-ledger.md`.

| Column | Internal name | Type | Required | Indexed | Notes |
|---|---|---|---|---|---|
| Title | `Title` | Text (built in) | Yes | No | The player's display name when the row was written. For reading only; never used in rules. |
| Player | `Player` (`PlayerId` on write) | Person (users only) | Yes | **Yes** | Totals filter on it (R2). |
| Source | `Source` | Choice | Yes | No | Values: `Mini Games`, `Daily Check-in`. New values are added by the script (FR-009). |
| Activity | `Activity` | Text | Yes | **Yes** | Tower Stack high scores filter on it; values include `Word Scramble`, `Tower Stack`, `Acronym Match` (later also `Daily Check-in`, `Streak Bonus`). |
| Points | `Points` | Number, 0 decimals, min 0 | Yes | No | 0 to 10 for Mini Games. 0 for practice. |
| ActivityDate | `ActivityDate` | Date only | Yes | No | The user's local date, written as site-local midnight (R3). |
| ActivityKey | `ActivityKey` | Text (255) | Yes | **Yes, unique values enforced** | See the key format below. |
| Details | `Details` | Multiple lines, plain text | No | No | JSON, see below. |

List settings: versioning off (rows are never edited), attachments off, `ReadSecurity = 1` (all items: SharePoint doesn't allow read-own with a unique column), `WriteSecurity = 2`, inheritance broken. Permissions: Owners have Full Control; Members and Visitors have "Points Contributor" (view + add only). See research R5.

### ActivityKey format (contract for every source)

```text
<user>|<awardType>|<YYYY-MM-DD>[|<playId>]
```

- `<user>`: email in lowercase (R1).
- `<awardType>`: `[a-z0-9-]+`. A once-a-day award uses the plain award type; a non-award row uses `<awardType>-practice` and must add a `<playId>`.
- `<YYYY-MM-DD>`: the user's local date. It always matches `ActivityDate`.
- Mini Games award: `user@contoso.com|minigames|2026-03-14`
- Mini Games practice: `user@contoso.com|minigames-practice|2026-03-14|9f2c41a07b3e`

### Details JSON (Mini Games)

```json
{ "v": 1, "game": "TowerStack", "rawScore": 13, "durationMs": 48210,
  "difficulty": "Normal", "practiceReason": "alreadyAwarded" }
```

| Key | When | Meaning |
|---|---|---|
| `v` | always | Schema version of Details (1). |
| `game` | always | `WordScramble`, `TowerStack` or `AcronymMatch`. |
| `rawScore` | always | Correct words, blocks stacked, or moves. |
| `durationMs` | always | Time from the first move to the game end. |
| `wordsInRound` | Word Scramble | Round size used for scaling. |
| `difficulty` | Tower Stack | `Easy`, `Normal` or `Hard`. |
| `pairs` | Acronym Match | Pairs in the game. |
| `practiceReason` | practice rows | `alreadyAwarded` (known before the game) or `raceLost` (the unique key rejected the add). |

## TypeScript models (`src/models/IPointsLedger.ts`)

```ts
type GameId = 'WordScramble' | 'TowerStack' | 'AcronymMatch';
type Difficulty = 'Easy' | 'Normal' | 'Hard';

interface IPointsSummary {
  total: number;          // sum of Points for the user
  today: number;          // sum of Points on today's key date
  awardedToday: boolean;  // a row with today's award key exists
}

interface ITowerStackLeaderboard {
  score: number;          // highest Tower Stack rawScore
  playerName?: string;    // Title from the matching ledger row, when recorded
}

interface IGameResult {    // produced by a game component when it ends
  game: GameId;
  rawScore: number;
  durationMs: number;
  details: Record<string, string | number>; // game-specific Details keys
}

interface IPlayToRecord {  // built by logic from an IGameResult and the current state
  source: string;          // 'Mini Games'
  activity: string;        // 'Tower Stack'
  awardType: string;       // 'minigames'
  points: number;          // 0..10, used only if the award is granted
  localDate: string;       // YYYY-MM-DD
  details: object;
}

type RecordOutcome =
  | { outcome: 'awarded'; points: number }
  | { outcome: 'practice'; reason: 'alreadyAwarded' | 'raceLost' };

interface IPointsLedgerService {
  getSummary(localDate: string): Promise<IPointsSummary>;
  getTowerStackLeaderboard(): Promise<ITowerStackLeaderboard | undefined>;
  recordPlay(play: IPlayToRecord, knownAwarded: boolean): Promise<RecordOutcome>;
}
```

`ITowerStackLeaderboard` contains the highest raw score and the recorded player display name. It is read-only and derived from Tower Stack ledger rows.

`IPointsLedgerService` and the ledger logic do not depend on any game, so Daily Check-in reuses them as they are.

## Game state (pure, in `src/logic/`)

### Word Scramble round

| Field | Notes |
|---|---|
| `words: string[]` | Picked from the effective list, upper-case, length ≥ 3, no duplicates. |
| `scrambled: string[]` | Each differs from its word. |
| `index`, `correct`, `skipped` | Progress. |
| States | `playing` → `finished` after the last word is answered or skipped. |

### Tower Stack

| Field | Notes |
|---|---|
| `blocks: {x, width}[]` | Units are a fraction of the container width (0..1). The base block width is 0.5. |
| `moving: {x, width, dir}` | Bounces between 0 and 1 − width. |
| `baseSpeed` | The difficulty's start speed (R8). |
| `speed` | `baseSpeed × min(2, 1 + 0.04 × blocks stacked)` (speed curve, R8). |
| `lastDrop` | `perfect` (within 0.02 of the block below: snaps, no cut), `trimmed` or `missed`. |
| `lastCut` | The piece cut off by the last drop (the whole block on a miss). Drawing only. |
| States | `ready` → `playing` → `over`. `drop` with an overlap ≤ 0 (with a tolerance of 0.002) moves to `over`. Score = `blocks.length − 1` (the base block does not count). |

### Acronym Match

| Field | Notes |
|---|---|
| `cards: {id, pairId, face: 'acronym' \| 'meaning', text, state: 'down' \| 'up' \| 'matched'}[]` | Shuffled. |
| `moves` | +1 each time a second card is flipped. |
| States | `idle` (0 up) → `oneUp` → `twoUp` (match → `idle`; mismatch → wait, then `hideMismatch` → `idle`) → `finished` when all cards are matched. |

## Settings (web part properties)

| Property | Type | Default | Valid |
|---|---|---|---|
| `game` | GameId | `WordScramble` | One of the three. |
| `listTitle` | string | `Points Ledger` | Non-empty after trim. |
| `words` | string (multiline) | built-in | Lines of letters only, length 3–15. Invalid lines are ignored. Needs ≥ 3 valid words, otherwise the defaults are used. |
| `wordsPerRound` | number | 5 | 3–20. |
| `difficulty` | Difficulty | `Normal` | One of the three. |
| `pairs` | string (multiline) | built-in | `ACRONYM \| Meaning`. The acronym is 1–10 characters, the meaning is 1–60. Needs ≥ 2 valid pairs, otherwise the defaults are used. |
| `pairCount` | number | 6 | 2–12, capped at the number of valid pairs. |
