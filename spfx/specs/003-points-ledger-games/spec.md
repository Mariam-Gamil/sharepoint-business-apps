# Feature Specification: Points Ledger and Mini Games

**Feature Branch**: `003-points-ledger-games`

**Created**: 2026-12-10

**Status**: Draft

**Input**: User description: "Build a points system for SharePoint Online made of a shared SharePoint list ("Points Ledger") and a set of web parts that read from it and write to it. The first two web parts are "Mini Games" and "Daily Check-in". More web parts will be added later and must use the same list without changing it." (Full description: shared ledger columns and rules, Mini Games with Word Scramble, Tower Stack and Acronym Match, once-a-day game points, both web parts showing the user's total and today's points, accessibility, theming, tenant-only data, and extensibility.)

**Scope decision (2026-12-10)**: The Daily Check-in web part is out of scope for this feature and will get its own spec later. This feature delivers the shared ledger and the Mini Games web part, and keeps the ledger ready for Daily Check-in and other sources.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Play a mini game and earn today's points (Priority: P1)

An employee opens a SharePoint page that has the Mini Games web part. Before playing, they see their total points, today's points, and a message saying whether this game can still earn points today. They play the game the page editor chose (Word Scramble, Tower Stack or Acronym Match). When the game ends they see their score, whether it earned points or was practice, and their updated totals.

**Why this priority**: This is the core value of the feature: an engaging activity that rewards people once a day and records it in the shared ledger. It needs the ledger to exist, so delivering it also proves the ledger works.

**Independent Test**: With only the ledger and the Mini Games web part on a page, a test user plays one game, sees points awarded, plays again and sees "practice", and the ledger shows two rows for that user (one with the score, one with 0 points).

**Acceptance Scenarios**:

1. **Given** a user who has not earned Mini Games points today, **When** they open the page, **Then** they see "You can earn points today" with their total and today's points.
2. **Given** that user, **When** they finish a game with a score of S, **Then** one ledger row is added with Source "Mini Games", Activity set to the game name, Points equal to the points for score S, today's date, and the raw score in Details, and their total and today's points increase by that amount.
3. **Given** a user who already earned Mini Games points today, **When** they open the page, **Then** they see "You already earned points today, so this game is practice".
4. **Given** that user, **When** they finish another game, **Then** one ledger row is added with 0 points, the result is shown as practice, and their totals do not change.
5. **Given** a user who has the game open in two browser tabs and has not earned points today, **When** they finish a game in both tabs, **Then** only one of the two games is awarded points; the other is recorded as practice and the user is told so.

---

### User Story 2 - Page editor sets up a game (Priority: P1)

A page editor adds the Mini Games web part to a page, picks a game from a dropdown, and fills in that game's settings (word list and words per round; difficulty; acronym pairs and number of pairs). Only the settings for the selected game are visible. Invalid or empty settings fall back to built-in defaults so the game always works.

**Why this priority**: Without configuration the games cannot be tailored to the organisation (for example company acronyms), and broken settings must never break the page.

**Independent Test**: An editor switches between the three games in the web part settings, confirms each shows only its own settings, enters invalid values, and confirms the game still plays using defaults.

**Acceptance Scenarios**:

1. **Given** the web part in edit mode, **When** the editor selects "Tower Stack", **Then** only the difficulty setting (Easy, Normal, Hard) is shown.
2. **Given** "Word Scramble" with an empty word list, **When** a user plays, **Then** the game uses the built-in word list.
3. **Given** "Acronym Match" with lines that do not follow "ACRONYM | Meaning", **When** a user plays, **Then** invalid lines are ignored, and if fewer than 2 valid pairs remain the built-in pairs are used.
4. **Given** any game, **When** the ledger list name setting is left empty, **Then** "Points Ledger" is used.

---

### User Story 3 - Points survive failures (Priority: P2)

If the ledger cannot be read or written (missing list, no permission, network error), the web parts keep working. Games stay playable, and the user sees a friendly message that their points were not saved or could not be loaded.

**Why this priority**: A broken ledger must never break the intranet page, and users must not be misled into thinking points were saved.

**Independent Test**: Point the web part at a list name that does not exist, or use a user without add permission, play a game, and confirm the game finishes and a "points were not saved" message appears.

**Acceptance Scenarios**:

1. **Given** the ledger list does not exist, **When** a user opens the web part, **Then** they see "List Points Ledger not found. Run the provisioning script." and the game remains playable without points.
2. **Given** a user without permission to add items, **When** they finish a game, **Then** the score is shown and a message says the points were not saved.
3. **Given** a network error while saving, **When** a game ends, **Then** the user sees that points were not saved; no partial or duplicate row is created.

---

### User Story 4 - Add a new points source later (Priority: P3)

The intranet team later adds another web part that awards points (Daily Check-in is next, for example). It writes to the same ledger with its own Source value and rules, and its points count in the Mini Games totals. The ledger's columns do not change.

**Why this priority**: This is a design constraint that protects the investment; it has no new user-facing behaviour in this version.

**Independent Test**: An administrator adds a ledger row with Source "Daily Check-in" for a test user, and the Mini Games web part includes it in that user's total and today's points.

**Acceptance Scenarios**:

1. **Given** a ledger row from a Source other than "Mini Games", **When** the user views the Mini Games web part, **Then** the row's points are included in their total and, if dated today, in today's points.
2. **Given** a row from another Source dated today, **When** the user views the Mini Games web part, **Then** it does not affect whether they can still earn game points today (daily limits belong to each Source).

---

### User Story 5 - Customize the game appearance (Priority: P2)

An employee chooses a visual theme and one of its backgrounds from the game appearance settings. They can preview the result before continuing to play. Their choice is remembered in that browser, while game rules and scoring remain unchanged.

**Independent Test**: Select a theme and background, confirm the preview and active game update, reload the page, and confirm the choice is restored. Complete a game and confirm its score is unchanged by the appearance choice.

**Acceptance Scenarios**:

1. **Given** a user opens appearance settings, **When** they browse the available themes, **Then** they can preview BlueCloud, Space, Neon, Nature, Sunset or Retro Arcade and choose from at least three backgrounds for each.
2. **Given** a user selects a theme or background, **When** the choice is applied, **Then** the games' visual styling updates without changing the controls, rules or score calculation.
3. **Given** a user has saved an appearance choice, **When** they revisit the page in the same browser, **Then** their selection is restored.
4. **Given** browser storage is unavailable, **When** a user selects an appearance, **Then** it remains active for the visit and the user is told it could not be saved.

---

### Edge Cases

- **Two tabs or double-click**: Two attempts to claim the same once-a-day award are made at nearly the same time. Only one is accepted by the ledger; the other is saved as practice.
- **Midnight**: A game that starts before midnight and finishes after midnight (user's local time) counts for the day on which it finished.
- **Time zones and travel**: "Today" is the user's device local date. A user who changes time zone could see a different "today"; this is accepted.
- **Practice plays and the unique key**: Practice rows must not block, or be blocked by, the once-a-day award key (see FR-012).
- **Game that is abandoned**: A game that is closed or left before it ends writes no row.
- **Score of zero**: A first game of the day that scores 0 still uses that day's award (saved with 0 points, not practice). [Assumption, see Assumptions]
- **Large history**: A user with thousands of rows still sees correct totals.
- **Deleted or renamed user**: Rows stay in the ledger; totals are based on the Player column, not the display name in Title.
- **List name differs between web parts**: Web parts pointed at different lists keep separate totals; this is the page editor's choice.
- **Keyboard-only and touch-only users**: Every game, including Tower Stack's drop action and Acronym Match card flips, is fully playable.
- **Appearance storage unavailable**: A selected appearance remains active for the current visit; the user is told it could not be saved.

## Requirements *(mandatory)*

### Functional Requirements

**Shared Points Ledger**

- **FR-001**: The system MUST store all points in one shared ledger list. Each award or play adds a new row; web parts MUST never edit or delete rows.
- **FR-002**: The ledger MUST have these columns: Title (player display name), Player (person), Source (choice), Activity (text, indexed), Points (number), ActivityDate (date only), ActivityKey (text, indexed, unique values enforced), Details (multi-line text holding JSON).
- **FR-003**: Each web part MUST have a "Points list name" setting, defaulting to "Points Ledger".
- **FR-004**: The ledger list, its columns, indexes on Player, Activity and the unique ActivityKey, and its permissions MUST be created by a provisioning script that a site administrator runs before the web parts are used. The web parts MUST NOT create or change the list. Running the script again MUST change nothing that already exists. When the list is missing, the web part MUST show "List <list name> not found. Run the provisioning script." and games stay playable without points.
- **FR-005**: A user's total points MUST be the sum of Points over all ledger rows where Player is that user, across all Sources.
- **FR-006**: A user's today's points MUST be the sum of Points over that user's rows whose ActivityDate is the user's local date.
- **FR-007**: Each web part MUST show only the signed-in user's own total and today's points. The Tower Stack high-score display in FR-046 is the only exception and shows one recorded score/name pair from the shared ledger.
- **FR-008**: Users MUST be able to add rows. They MUST NOT be able to edit or delete rows created by other users. (Site owners manage the list.)
- **FR-009**: Source MUST start with the values "Mini Games" and "Daily Check-in" (reserved for the next web part). Adding a value for a future web part MUST be an additive update of the provisioning script, with no change to the list's columns.

**Shared rules**

- **FR-010**: "Today" MUST be the user's local date at the moment the activity finishes.
- **FR-011**: A once-a-day award MUST use an ActivityKey made of user, award type and date (for example `user@contoso.com|minigames|2026-03-14`). Before saving an award, the web part MUST check whether a row with that key exists; if one does, the activity is treated as already rewarded.
- **FR-012**: Rows that are not once-a-day awards (practice plays) MUST use an ActivityKey that is unique per play, so they never collide with the award key or with each other.
- **FR-013**: If saving an award is rejected because the key already exists (for example from a second tab), the system MUST save the play as a 0-point practice row and tell the user it was practice.
- **FR-014**: If reading or saving fails for any reason (no permission, list missing, network error), the web part MUST keep working and MUST show a friendly, non-technical message saying the points were not loaded or not saved. A failed save MUST NOT be reported as success.

**Mini Games web part**

- **FR-020**: The page editor MUST choose one game per web part from a dropdown: Word Scramble, Tower Stack, Acronym Match. Only the selected game's settings are shown.
- **FR-021**: Empty or invalid settings MUST fall back to built-in defaults, so the game is always playable.
- **FR-022 Word Scramble**: Shows scrambled words one at a time (the scrambled form never equals the answer). The player types an answer (checked without regard to letter case or surrounding spaces) or presses Skip. At the end of the round, the final score is shown with a Play again option. Settings: word list (one per line) and words per round (default 5). If the list has fewer words than the round size, the round uses all available words.
- **FR-023 Tower Stack**: A block slides left and right above the tower. The player drops it with a click, a tap or the Space key. The part that overhangs the block below is cut off, so the tower gets narrower. A drop that lands within 2% of the game width of the block below is a **Perfect** drop: the block snaps onto the block below, nothing is cut, and "Perfect" is announced. The block speeds up by 4% of its start speed for each block stacked, up to 2× the start speed. The game ends when a block misses the tower completely. The score is the number of blocks successfully stacked. Setting: difficulty Easy, Normal or Hard (default Normal), where harder means a faster start speed. The game is drawn in 3D; a browser without WebGL sees a friendly message instead of the game. (Perfect and speed curve: owner decision 2026-12-10.)
- **FR-024 Acronym Match**: A grid of face-down cards, half showing acronyms and half showing meanings. The player flips two cards at a time; a matching acronym and meaning stay face up, otherwise both turn back. The game ends when all pairs are matched. The score is based on the number of moves (fewer moves give a higher score). Settings: pairs, one per line, as `ACRONYM | Meaning`, and number of pairs to use (default 6), picked at random from the valid pairs.
- **FR-025**: When a game finishes, exactly one ledger row MUST be added: Source "Mini Games", Activity the game name, ActivityDate today, Details containing at least the raw score and game duration.
- **FR-026**: Each user MUST earn Mini Games points at most once per day across all three games. The first finished game of the day earns points; every later game that day is saved with 0 points and shown as practice.
- **FR-027**: Points for the first game of the day MUST be the game's raw score converted to a whole number from 0 to 10, so every game is worth the same. The raw score is always kept in Details.
  - **Word Scramble**: raw score = words answered correctly. Points = round(10 × correct ÷ words in the round). Example: 3 of 5 correct = 6 points.
  - **Tower Stack**: raw score = blocks stacked. Points = blocks stacked ÷ 3 on Easy, ÷ 2 on Normal, ÷ 1 on Hard, rounded down, with a maximum of 10. Example: 13 blocks on Normal = 6 points.
  - **Acronym Match**: raw score = moves (one move = two cards flipped). Points = 10 − (moves − number of pairs), with a minimum of 1. A perfect game (moves = pairs) earns 10.
- **FR-028**: Before a game starts and after it ends, the player MUST see a clear message: "You can earn points today" or "You already earned points today, so this game is practice", and after the game the points earned or "practice".

**General**

- **FR-040**: All web parts MUST be usable with mouse, touch and keyboard only, with visible focus, labelled controls, and status shown in text as well as color.
- **FR-041**: All web parts MUST follow the SharePoint site theme and work on desktop and mobile widths. Mini Games' default BlueCloud appearance MUST follow the current site theme; a player-selected visual theme may override its game colors and background.
- **FR-044**: Mini Games MUST default to the SharePoint theme and offer six selectable visual themes (BlueCloud, Space, Neon, Nature, Sunset and Retro Arcade), with at least three background options per theme. The player MUST be able to preview and select an appearance. The selected appearance is stored in the browser only; if storage is unavailable, the current selection remains active and a visible message explains it was not saved.
- **FR-045**: Each game MUST show a shared elapsed-time indicator while it is active and after it ends. Elapsed time is informational only and MUST NOT affect controls, game rules or points.
- **FR-046**: Tower Stack MUST show the highest raw score and the recorded Title for the matching Tower Stack ledger row before play. It MUST read from the existing Points Ledger using the indexed Activity column and existing read access; it MUST NOT create a list or require new permissions. It MUST show a loading state while reading, "No scores yet" for an empty result, and a visible error on failure; it MUST NOT invent scores or names.
- **FR-042**: No data MUST leave the SharePoint tenant, and no additional sign-in MUST be required; the signed-in SharePoint user is the player.
- **FR-043**: Adding a future points web part MUST require only a new Source value and its own rules, with no change to the ledger's columns.

### Key Entities

- **Points Ledger row**: One event in a user's points history. Who (Player, display name in Title), where it came from (Source), what was done (Activity), how many points (Points, 0 for practice), which day (ActivityDate), its once-a-day identity (ActivityKey), and extra JSON data (Details: raw score, duration, streak length). Rows are append-only.
- **Player**: The signed-in SharePoint user. Owns many ledger rows. Totals are derived, never stored.
- **Source**: A web part that writes to the ledger (Mini Games now; Daily Check-in and others later). Each Source owns its own rules and award types.
- **Award type**: A once-a-day reward within a Source (in this version only the Mini Games daily award). Defines the middle part of the ActivityKey.
- **Game settings**: Per web part instance: chosen game, list name, and that game's options (word list, words per round, difficulty, acronym pairs, pair count).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A first-time user can start a game and see the result of their first round, including whether it earned points, within 2 minutes without help.
- **SC-002**: In testing, 100% of attempts to earn the same once-a-day award twice (same day, including two tabs) result in exactly one awarded row.
- **SC-003**: A user's total and today's points shown in the web part match the sum of their ledger rows in 100% of checks, including users with more than 5,000 rows in the list.
- **SC-004**: Totals appear within 3 seconds of the page loading for a user with up to 1,000 ledger rows.
- **SC-005**: In every tested failure (missing list, no add permission, network off), the page stays usable and the user sees a "not saved" or "not loaded" message; 0 failures are reported as success.
- **SC-006**: Each game can be completed using only a keyboard, and using only touch on a phone-sized screen.
- **SC-007**: A test user without owner rights cannot edit or delete another user's ledger row.
- **SC-008**: A row from another Source counts in the Mini Games totals with no change to the list's columns.

## Assumptions

- The once-a-day Mini Games award is shared across all three games and all Mini Games web parts on the site that use the same ledger: one award per user per day in total, not one per game.
- The first finished game of the day uses the award even if its score is 0; there is no "retry for a better score".
- A game counts as finished only when it reaches its end state; abandoned games write nothing. A Word Scramble round where every word is skipped is finished.
- Practice rows are kept in the ledger (with 0 points) as history, as the description asks.
- Default content: a built-in list of at least 20 general workplace and technology words for Word Scramble, and at least 10 common technology acronym pairs for Acronym Match.
- Points are whole numbers of 0 or more; no negative points.
- Site owners and administrators can manage, correct or remove ledger rows directly in the list; the web parts offer no admin screens.
- No cross-game leaderboard, rewards catalog, points spending or reporting in this version. Tower Stack's single high-score display is defined by FR-046.
- Out of scope: the Daily Check-in web part (check-ins, streaks, Streak Bonus). It will have its own spec and will use this ledger unchanged.
- The game points scale (FR-027) was chosen so every game is worth at most 10 points a day. The divisors and the Acronym Match formula are starting values that the business can tune later in the spec.
- Only the signed-in user's rows are read for points totals. Tower Stack's high-score display reads only the score and recorded display name from matching Tower Stack rows, using the list's existing all-items read access.
- This spec covers the Dev site first; promotion to Test and Production follows the project's usual release process.
