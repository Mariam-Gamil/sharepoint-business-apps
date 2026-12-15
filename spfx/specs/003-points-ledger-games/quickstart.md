# Quickstart: validate Points Ledger and Mini Games

## Prerequisites

- Node 22 LTS (`node --version` starts with v22). Run commands from `spfx/`.
- PnP.PowerShell and an Entra app ID for interactive sign-in (the human runs the script).
- Two test accounts on the Dev site: an owner, and a member who is not an owner.

## 1. Provision (human, Dev only)

```powershell
./provisioning/points-ledger/provision.ps1 -SiteUrl <dev-site-url> -ClientId <entra-app-id>
```

Expected first run: the list "Points Ledger", 7 columns, indexes on `Player`, `Activity` and `ActivityKey` (unique), the "Points Contributor" role, and the Members and Visitors role assignments are created. A second run: everything shows "skipped" and the count of created items is 0.

Check in List settings: ActivityKey shows "Enforce unique values: Yes"; Advanced settings shows "Read all items" and "Create items and edit items that were created by the user".

## 2. Automated checks

```powershell
npm test
```

```powershell
npm run test:coverage
```

```powershell
gulp clean; gulp bundle --ship; gulp package-solution --ship
```

Expected: all tests pass, with `src/services` and `src/logic` at 80% coverage or more. The test lists are in [contracts/logic.md](contracts/logic.md), [contracts/ledger-service.md](contracts/ledger-service.md) and [contracts/web-part.md](contracts/web-part.md).

## 3. Manual scenarios on the Dev test page

Add three Mini Games web parts to the Dev test page (`SitePages/Test.aspx`): one for each game, all with the list name "Points Ledger".

| # | Steps | Expected | Spec |
|---|---|---|---|
| 1 | Sign in as the member with no rows. Open the page. | Total 0, today 0, "You can earn points today". | US1-1 |
| 2 | Finish Word Scramble with 3 of 5 correct. | "You earned 6 points!", total 6, today 6. One row: Source Mini Games, Activity Word Scramble, Points 6, key `<email>\|minigames\|<today>`. | US1-2, FR-027 |
| 3 | Finish Tower Stack. | Shown as practice, 0 points, totals unchanged. A row with a `minigames-practice` key. | US1-3/4, FR-026 |
| 4 | Next day (or delete the award row as the owner), open the page in two tabs, and finish a game in both. | One tab is awarded and the other is practice ("raceLost"). Exactly one award row. | US1-5, SC-002 |
| 5 | In edit mode, switch the game dropdown. | Only that game's settings are visible. | US2-1 |
| 6 | Clear the word list; enter bad acronym lines. | The games still play with the defaults. | US2-2/3 |
| 7 | Set the list name to "Missing List". | "List Missing List not found. Run the provisioning script." The game is still playable. | US3-1 |
| 8 | As the member, try to edit or delete a row in the list (UI or REST). | Access denied. (Members can see all rows in the list; points totals show only their own, while Tower Stack shows the single high score/name pair.) | FR-008, SC-007 |
| 9 | As the owner, add a row with Source Daily Check-in, 3 points, and today's key for the member. | The member's total and today each go up by 3; eligibility for game points does not change. | US4, SC-008 |
| 10 | Play each game with the keyboard only, and on a phone-sized screen with touch. | Each game can be completed; status is given in text. | FR-040, SC-006 |
| 11 | Switch the site theme (and a dark section background). | Colors follow the theme. | FR-041 |
| 12 | In DevTools, block network requests, then finish a game. | "Your points were not saved." The game is still usable. | US3-3, SC-005 |
| 13 | Open Customize look, select each visual theme, and cycle its three backgrounds. | The preview and game backdrop update; controls and scoring do not change. | US5, FR-044 |
| 14 | Select a background, reload the page, then complete a game. | The background is restored; the elapsed timer is visible and does not affect the score. | US5, FR-045 |
| 15 | Open Tower Stack with existing Tower Stack rows, then test with no Tower Stack rows. | The highest raw score and recorded player name are shown; an empty history says "No scores yet"; loading and read errors are visible. | FR-046 |

Stop `gulp serve` when finished.
