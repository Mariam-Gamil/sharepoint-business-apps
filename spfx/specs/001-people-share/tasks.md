---

description: "Task list for the People Share web part"
---

# Tasks: People Share

**Input**: Design documents from `specs/001-people-share/`

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/people-share-web-part.md](./contracts/people-share-web-part.md), [quickstart.md](./quickstart.md)

**Tests**: Included. CLAUDE.md requires tests for every `src/logic/` function (each allowed and blocked case) and component tests (renders, empty state, error state). Write each test task first and check that it fails before the matching implementation task.

**Organization**: Tasks are grouped by user story so each story can be built and tested on its own.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies on unfinished tasks)
- **[Story]**: The user story the task belongs to (US1, US2)
- All paths are relative to `spfx/`

## Ground rules for every task

- Start from `main` on a branch named `feature/<issue-number>-people-share` (CLAUDE.md workflow rule 1).
- Do not add dependencies or upgrade anything. Use `@fluentui/react` 8, already installed.
- `src/logic/peopleShare.ts` imports nothing from React, PnPjs or SPFx. Messages and defaults are passed in as parameters.
- No SharePoint calls, no `getSP()`, no `src/services/` file, no `provisioning/` folder (research R-02).
- Follow the Announcements web part as the pattern: `src/webparts/announcements/`, `src/logic/announcements.ts`, `src/webparts/announcements/components/Announcements.test.tsx`.

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Register the new web part in the existing solution.

- [X] T001 Create the strings files `src/webparts/peopleShare/loc/mystrings.d.ts` (interface `IPeopleShareWebPartStrings`, module `PeopleShareWebPartStrings`) and `src/webparts/peopleShare/loc/en-us.js` with every key from data-model.md "Fixed content" (`Title`, `Description`, `SubmitLabel`, `OpensInNewTab`, `InvalidUrlMessage`) plus the property pane keys from contracts/people-share-web-part.md §2: `PropertyPaneDescription`, `SettingsGroupName`, `DestinationUrlFieldLabel` ("Submit link"), `DestinationUrlFieldDescription`, `BackgroundImageUrlFieldLabel` ("Background image URL"), `BackgroundImageUrlFieldDescription`. Text must match spec FR-002 to FR-004 word for word.
- [X] T002 [P] Register the bundle `people-share-web-part` (entrypoint `./lib/webparts/peopleShare/PeopleShareWebPart.js`, manifest `./src/webparts/peopleShare/PeopleShareWebPart.manifest.json`) and the localized resource `PeopleShareWebPartStrings` (`lib/webparts/peopleShare/loc/{locale}.js`) in `config/config.json`.
- [X] T003 [P] Bump the version for a new feature (research R-09): `solution.version` and `features[0].version` to `1.2.0.0` in `config/package-solution.json`, and `version` to `0.2.0` in `package.json`.

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Files that both user stories need.

**⚠️ CRITICAL**: No user story work can begin until this phase is complete.

- [X] T004 Create `src/webparts/peopleShare/PeopleShareWebPart.manifest.json` per contracts/people-share-web-part.md §1: new GUID `id`, alias `PeopleShareWebPart`, `supportsThemeVariants: true`, group Advanced, title "People Share", icon `Feedback`, and `preconfiguredEntries[0].properties` with the defaults for data-model.md `People Share settings.destinationUrl` and `People Share settings.backgroundImageUrl`. This is the only place the default link appears (no hardcoded URL in `.ts`/`.tsx`).
- [X] T005 [P] Create `src/webparts/peopleShare/components/defaultBackground.ts` exporting the SVG from `specs/001-people-share/design/default-background.svg` as an inlined data URI (`'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)`), following `src/webparts/announcements/components/defaultImage.ts` (research R-07). Copy the SVG markup exactly; do not redraw it.
- [X] T006 [P] Create `src/webparts/peopleShare/components/IPeopleShareProps.ts` with `title`, `description`, `submitLabel`, `opensInNewTabText`, `destinationUrl?: string`, `backgroundImageUrl?: string`, `defaultBackgroundSrc: string`.

**Checkpoint**: The solution knows about the web part; user stories can start.

---

## Phase 3: User Story 1 - Employee discovers People Share and opens it (Priority: P1) 🎯 MVP

**Goal**: An employee sees the section (default background, fixed title, description, "Submit") and "Submit" opens the default link in a new tab, with keyboard and screen reader support.

**Independent Test**: Add the web part to a page with its preconfigured settings, check the text and image, select "Submit" with mouse and keyboard, and confirm a new tab opens (quickstart Q-01 to Q-04).

### Tests for User Story 1 ⚠️ write first, check they fail

- [X] T007 [P] [US1] Write tests in `src/logic/peopleShare.test.ts` for `getSafeDestinationUrl` and `shouldShowSubmit` (data-model.md `People Share settings.destinationUrl`). Allowed: `https://…`, `http://…`, mixed case scheme `HTTPS://…`, leading/trailing spaces are trimmed. Blocked (returns `undefined` / `false`): `undefined`, `''`, `'   '`, `javascript:alert(1)`, `JavaScript:…`, `data:text/html,…`, `mailto:…`, `//intranet/x`, `intranet/Employees`. No mocks.
- [X] T008 [P] [US1] Write component tests in `src/webparts/peopleShare/components/PeopleShare.test.tsx` covering contract C-01, C-02, C-04, C-05, C-06: renders the exact title (as a heading), description and "Submit"; the link has `href` = the URL, `target="_blank"`, `rel="noopener noreferrer"`; the link is reachable with `userEvent.tab()`; the link's accessible description is "(opens in a new tab)" (`toHaveAccessibleDescription`); the image has `alt=""` and `aria-hidden="true"` and uses `defaultBackgroundSrc` when `backgroundImageUrl` is empty; the section is a region named "People Share".

### Implementation for User Story 1

- [X] T009 [US1] Implement `getSafeDestinationUrl(url?: string): string | undefined` and `shouldShowSubmit(url?: string): boolean` in `src/logic/peopleShare.ts` per data-model.md "Derived values" (data-model.md `People Share settings.destinationUrl`). Add a header comment pointing to `specs/001-people-share/spec.md` FR-005 to FR-007. Make T007 pass.
- [X] T010 [P] [US1] Create `src/webparts/peopleShare/components/PeopleShare.module.scss` (and the matching `PeopleShare.module.scss.ts` class map, as in the Announcements web part) to match `specs/001-people-share/design/people-share-design.png` using the layers and tokens in research R-10: card with `position: relative`, `border-radius: 16px`, `overflow: hidden`, `min-height: 400px`, full column width, orange-to-black gradient background; decorative image `position: absolute; inset: 0; width/height 100%; object-fit: cover`; contrast overlay (`::after`); text block at the bottom left (flex column, `justify-content: flex-end`, 24 px padding) above the overlay; white title 26 px/600, white description 13 px/1.45; white button with black text, 4 px radius, min width 138 px (override the Fluent `PrimaryButton` theme colours); text wraps (`overflow-wrap: anywhere`); responsive down to 320 px; a visible 2 px white `:focus-visible` outline; and a `.visuallyHidden` class (FR-001, FR-010, FR-011, contract C-08, C-10).
- [X] T011 [US1] Implement `src/webparts/peopleShare/components/PeopleShare.tsx`: a `<section>` labelled by the `<h2>` title, the decorative `<img alt="" aria-hidden="true">`, the description `<p>`, and when `shouldShowSubmit` is true a Fluent UI `PrimaryButton` with `href` from `getSafeDestinationUrl`, `target="_blank"`, `rel="noopener noreferrer"`, `aria-describedby` pointing to a visually hidden span with `opensInNewTabText` (contract §3, research R-05). Use a unique id per instance with `getId('peopleShare')` from `@fluentui/react`, kept in a `useRef`/`useState` initializer so it stays stable across renders (`@fluentui/react-hooks` is only a transitive package, so don't import it). Make T008 pass.
- [X] T012 [US1] Implement `src/webparts/peopleShare/PeopleShareWebPart.ts` following `AnnouncementsWebPart.ts`: interface `IPeopleShareWebPartProps { destinationUrl: string; backgroundImageUrl: string; }`, `render()` passes the fixed strings from `PeopleShareWebPartStrings`, the two properties and `defaultBackgroundSrc` to `PeopleShare`; `onDispose` unmounts; `dataVersion` 1.0. Return a property pane with one empty "Settings" group for now (fields come in US2). No `getSP()` call.
- [X] T013 [US1] Run `npm test` and `gulp bundle` and fix any failure.

**Checkpoint**: User Story 1 works on its own with the default settings: the MVP.

---

## Phase 4: User Story 2 - Page owner places and configures the section (Priority: P2)

**Goal**: A page owner can change only the Submit link and the background image. An empty or unsafe link hides the button, and a broken image falls back to the default.

**Independent Test**: Edit the web part on the Dev test page, change the link, clear it, enter `javascript:alert(1)`, set a valid and a broken image URL, and confirm the results (quickstart Q-05 to Q-10).

### Tests for User Story 2 ⚠️ write first, check they fail

- [X] T014 [P] [US2] Add tests to `src/logic/peopleShare.test.ts` for `validateDestinationUrl(value, message)` (data-model.md `People Share settings.destinationUrl`): returns `''` for `''`, `'   '`, `https://…`, `http://…`; returns the passed-in message for `javascript:…`, `ftp://…`, `intranet/x`. And for `resolveBackgroundSrc(url, hasFailed, defaultSrc)` (data-model.md `People Share settings.backgroundImageUrl`): returns the trimmed URL when set and not failed; returns `defaultSrc` when `undefined`, `''`, `'  '`, or when `hasFailed` is `true`.
- [X] T015 [P] [US2] Add component tests to `src/webparts/peopleShare/components/PeopleShare.test.tsx` covering contract C-03 and C-07: empty `destinationUrl` → no "Submit" link, title and description still shown (empty state); `javascript:alert(1)` → no link; a custom `backgroundImageUrl` is used as the image `src`; `fireEvent.error` on the image → `src` becomes `defaultBackgroundSrc` (error state); changing `backgroundImageUrl` via `rerender` after a failure shows the new URL again.

### Implementation for User Story 2

- [X] T016 [US2] Implement `validateDestinationUrl(value: string, invalidMessage: string): string` and `resolveBackgroundSrc(url: string | undefined, hasFailed: boolean, defaultSrc: string): string` in `src/logic/peopleShare.ts` per data-model.md "Derived values" (data-model.md `People Share settings.destinationUrl`, `People Share settings.backgroundImageUrl`). Reuse `getSafeDestinationUrl` inside `validateDestinationUrl`. Make T014 pass.
- [X] T017 [US2] Update `src/webparts/peopleShare/components/PeopleShare.tsx`: keep `imageFailed` state, set it on the image `onError`, reset it when `backgroundImageUrl` changes, and pick the `src` with `resolveBackgroundSrc` (data-model.md "State", research R-06). Make T015 pass.
- [X] T018 [US2] Add the property pane fields to `src/webparts/peopleShare/PeopleShareWebPart.ts` per contracts/people-share-web-part.md §2: `PropertyPaneTextField('destinationUrl', …)` with `onGetErrorMessage` calling `validateDestinationUrl(value, strings.InvalidUrlMessage)`, and `PropertyPaneTextField('backgroundImageUrl', …)` (data-model.md `People Share settings.destinationUrl`, `People Share settings.backgroundImageUrl`). Do not add fields for title, description or button label (FR-007b).
- [X] T019 [US2] Run `npm test` and `gulp bundle` and fix any failure.

**Checkpoint**: User Stories 1 and 2 both work.

---

## Phase 5: Polish & Cross-Cutting Concerns

- [X] T020 Run `npm run test:coverage` and confirm `src/logic` and `src/services` stay at 80% or higher, with `src/logic/peopleShare.ts` fully covered.
- [X] T021 Run the ship build `gulp clean && gulp bundle --ship && gulp package-solution --ship` and confirm `sharepoint/solution/business-apps.sppkg` contains People Share at version 1.2.0.0. Do not commit the `.sppkg`.
- [ ] T022 Run the manual checks Q-01 to Q-15 in `specs/001-people-share/quickstart.md` with `gulp serve`, including keyboard, Narrator, a one-third column, phone width, 200% zoom and a side-by-side comparison with `specs/001-people-share/design/people-share-design.png`. Stop `gulp serve` afterwards.
- [X] T023 [P] Decided 2026-11-26: keep it in `specs/001-people-share/` (no copy in docs/business-cycles). Decide with the human where the spec lives for `/implement-spec`: point it at `specs/001-people-share/spec.md`, or add `../docs/business-cycles/people-share.md` (plan Complexity Tracking). Do not decide this alone.
- [ ] T024 Open the PR with every template section filled: `Closes #<n>`, How to test on the Dev test page (quickstart Q-01 to Q-15), Version 1.2.0.0, Provisioning "None: People Share uses no lists". Attach a screenshot of the web part next to the design, and note that the visual values come from a screenshot, not the Figma file.

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies.
- **Foundational (Phase 2)**: Depends on Setup. Blocks both user stories.
- **User Story 1 (Phase 3)**: Depends on Foundational.
- **User Story 2 (Phase 4)**: Depends on Foundational. It edits the same files as US1 (`peopleShare.ts`, `PeopleShare.tsx`, `PeopleShareWebPart.ts`), so run it after US1 unless the files are split.
- **Polish (Phase 5)**: Depends on both stories.

### Task Dependencies

- T001 → T012, T018 (strings module)
- T002, T004 → T012 (bundle and manifest)
- T005, T006 → T008, T011
- T007 → T009; T008 → T011; T009, T010 → T011; T011 → T012 → T013
- T014 → T016; T015 → T017; T016 → T017, T018; T017, T018 → T019
- T019 → T020 → T021 → T022 → T024

### Parallel Opportunities

- Phase 1: T002 and T003 in parallel after T001 (or alongside it: different files).
- Phase 2: T005 and T006 in parallel after T004.
- US1: T007, T008 and T010 in parallel (different files).
- US2: T014 and T015 in parallel.
- Polish: T023 can happen any time.

---

## Parallel Example: User Story 1

```text
Task: "T007 Write getSafeDestinationUrl / shouldShowSubmit tests in src/logic/peopleShare.test.ts"
Task: "T008 Write component tests in src/webparts/peopleShare/components/PeopleShare.test.tsx"
Task: "T010 Create src/webparts/peopleShare/components/PeopleShare.module.scss"
```

## Parallel Example: User Story 2

```text
Task: "T014 Add validateDestinationUrl / resolveBackgroundSrc tests in src/logic/peopleShare.test.ts"
Task: "T015 Add empty-link and image-fallback tests in src/webparts/peopleShare/components/PeopleShare.test.tsx"
```

---

## Implementation Strategy

### MVP First (User Story 1 only)

1. Phase 1: Setup
2. Phase 2: Foundational
3. Phase 3: User Story 1
4. **Stop and validate**: quickstart Q-01 to Q-04 with the default settings
5. The MVP shows the section and opens the default link

### Incremental Delivery

1. Setup + Foundational → the web part is registered
2. User Story 1 → employees can use it with the defaults (MVP)
3. User Story 2 → page owners can set the link and image for each environment
4. Polish → coverage, ship build, manual checks, PR

One issue = one PR (CLAUDE.md rule 4), so both stories ship in the same PR.

---

## Notes

- [P] tasks = different files, no dependencies on unfinished tasks
- Write tests first and check that they fail before implementing
- Before every push run `npm test` and the ship build; both must pass
- Commit messages: `feat(#<n>): …`
