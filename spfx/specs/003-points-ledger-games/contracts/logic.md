# Contract: Pure logic (`src/logic/`)

No PnPjs, React or globals. Randomness comes in as `rng: () => number` (0 ≤ n < 1), and time as `now: Date` or `dtMs`. Every function has tests for each allowed and blocked case.

## pointsLedger.ts (shared by all sources)

| Function | Rule (spec) | Key cases to test |
|---|---|---|
| `localDateKey(now: Date): string` | FR-010 | Pads month and day; uses the local date, not UTC (just before and after midnight). |
| `userKey(email, loginName): string` | R1 | Lowercase and trim; falls back to the login name with `\|` → `_`; throws on both empty. |
| `buildAwardKey(user, awardType, date)` | FR-011 | Format; rejects an awardType that doesn't match `[a-z0-9-]+`. |
| `buildPracticeKey(user, awardType, date, playId)` | FR-012 | `-practice` suffix and playId; is never equal to the award key. |
| `keyDate(key): string \| undefined` | R3 | Third segment; undefined for a malformed key. |
| `summarize(rows, user, date)` | FR-005, FR-006, R4 | Total over all sources; today only from the key date; `awardedToday` only for `<user>\|minigames\|<date>`; nulls and negative Points count as 0. |
| `isDuplicateKeyError(error): boolean` | R4 | Matches the duplicate message at status 400, 409 or 500; false for 403, 404, network and other 500 errors. |
| `odataEscape(value)` | R4 | `'` → `''`. |
| `pointsForGame(game, rawScore, ctx)` | FR-027 | Word Scramble: 0/5 → 0, 3/5 → 6, 5/5 → 10. Tower Stack: Easy 13 → 4, Normal 13 → 6, Hard 13 → 10, Hard 25 → 10, 0 → 0. Acronym Match: moves = pairs → 10, pairs + 3 → 7, pairs + 20 → 1. Always an integer from 0 to 10. |
| `buildPlay(result, settings, date)` | FR-025 | Source "Mini Games", Activity display name, awardType `minigames`, Details with `v: 1`. |
| `eligibilityMessage(summary)` | FR-028 | Earn or practice text key. |

## wordScramble.ts

| Function | Cases |
|---|---|
| `parseWords(text)` | Trim, upper-case, letters only, length 3–15, dedupe; fewer than 3 valid → defaults. |
| `effectiveRoundSize(n, available)` | Invalid → 5; clamped to 3–20 and to the number of available words. |
| `pickWords(words, n, rng)` | n distinct words. |
| `scramble(word, rng)` | The result is a permutation that is never equal to the word; words with all letters the same are excluded earlier. |
| `isCorrect(answer, word)` | Ignores case and spaces at the ends; wrong → false. |
| `roundReducer(state, action)` | `answer` (correct or wrong), `skip`, `finished` after the last word, and no change once finished. |

## towerStack/engine.ts

| Function | Cases |
|---|---|
| `speedFor(difficulty)` | Easy < Normal < Hard; an invalid value counts as Normal. |
| `speedAt(baseSpeed, stacked)` | +4% of the start speed per block; capped at 2×; harder levels stay faster; a negative count is 0. |
| `isPerfect(moving, top)` | True within 0.02 (either side), false outside. |
| `newGame(difficulty)` | Base block 0.5 wide and centred. |
| `step(state, dtMs)` | Moves the block and bounces at 0 and 1 − width; no change when the game is not playing. |
| `drop(state)` | Perfect (within 0.02) snaps with no cut; a partial overlap cuts to the overlap and reports the cut piece on the correct side; the speed rises after each block; no overlap → `over` with the whole block as the cut piece; a tiny overlap below the tolerance → `over`. |
| `score(state)` | Blocks stacked, not counting the base. |

## acronymMatch.ts

| Function | Cases |
|---|---|
| `parsePairs(text)` | Valid lines; a missing `\|`, empty sides or a length over the limit are ignored; duplicate acronyms are ignored; fewer than 2 valid → defaults. |
| `effectivePairCount(n, available)` | Invalid → 6; clamped to 2–12 and to the number available. |
| `buildDeck(pairs, count, rng)` | 2 × count cards, each pair has one acronym and one meaning, shuffled. |
| `matchReducer(state, action)` | Flip the first card; flip the same card again (ignored); match; mismatch → `twoUp`; a flip while `twoUp` is ignored; `hideMismatch`; a flip on a matched card is ignored; `finished` with the move count. |
