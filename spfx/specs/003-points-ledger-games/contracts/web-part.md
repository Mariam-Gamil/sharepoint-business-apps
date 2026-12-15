# Contract: Mini Games web part (UI)

## Manifest

- Alias `MiniGamesWebPart`, title "Mini Games", `supportsThemeVariants: true`, `supportedHosts: ["SharePointWebPart"]`.
- Preconfigured properties: `game: 'WordScramble'`, `listTitle: 'Points Ledger'`, `wordsPerRound: 5`, `difficulty: 'Normal'`, `pairCount: 6`.

## Property pane

| Group | Fields | Shown when |
|---|---|---|
| General | Game (dropdown), Points list name (text) | Always |
| Word Scramble | Words, one per line (multiline); Words per round (number) | game = WordScramble |
| Tower Stack | Difficulty (dropdown) | game = TowerStack |
| Acronym Match | Pairs, `ACRONYM \| Meaning` per line (multiline); Number of pairs (number) | game = AcronymMatch |

Validators warn the editor but never block. The effective values fall back to defaults (FR-021).

## Component tree and states

```text
MiniGames (container; gets IPointsLedgerService, settings, now(), rng)
├── PointsSummary     total · today · banner
└── <Game>            WordScramble | TowerStack | AcronymMatch, calls onFinished(IGameResult)
```

| Container state | Shows |
|---|---|
| `loading` | A spinner with the label "Loading your points". The game is already playable. |
| `ready` | Total, today, and the banner "You can earn points today" or "You already earned points today, so this game is practice". |
| `summaryError` | A warning MessageBar: "List <title> not found. Run the provisioning script." / "You do not have access to the list <title>." / "Your points could not be loaded." The game stays playable. |
| `saving` | After the game ends: "Saving your result…" |
| `saved` | Award: "You earned N points!" and the summary is refreshed. Practice: "Practice game: no points. You already earned today's points." |
| `saveError` | "Your points were not saved. <reason>" plus the score. Play again stays available. |

## Accessibility and input (FR-040, FR-041)

- Each game has one focusable game area. Status changes are announced with `aria-live="polite"`.
- **Word Scramble**: a labelled answer field; Enter submits; Skip and Play again buttons.
- **Tower Stack**: before play, the side panel shows the highest score and recorded player name from the Points Ledger, with loading, empty and error states, plus a Start button. After game over, it shows the result card. The game area is a focusable region with `role="application"` and an `aria-label` that explains Space or Enter to drop; the WebGL canvas has its own `aria-label`; a visible Drop button for touch and mouse; a live region announces the height, "Perfect" and "Game over". With `prefers-reduced-motion` the camera moves instantly and nothing falls. Without WebGL a message replaces the game.
- **Acronym Match**: the cards are `<button>`s in a grid; Tab or arrow keys move between them; the label gives the position and the face-up text; a matched card says "matched" in its label.
- Text says earned or practice, not only color. Colors come from the theme palette. The layout works from 320 px wide.

## Component test checklist

- **MiniGames**: renders the summary data; empty summary (0/0); summary error with the game still playable; award flow (fake service returns `awarded`); practice flow; save error message; summary refresh after an award.
- **PointsSummary**: earn banner and practice banner.
- **Each game**: plays to the end with keyboard events and calls `onFinished` with the expected raw score (rng is injected); Play again resets.
- **TowerStack**: uses fake timers and an injected frame scheduler.
