# Implementation Plan: People Share

**Branch**: `001-people-share` (implementation branch per CLAUDE.md: `feature/<issue-number>-people-share`) | **Date**: 2026-11-26 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/001-people-share/spec.md`

## Summary

Add a static **People Share** web part to the existing SPFx solution. It shows a background image, the fixed title "People Share", the fixed description and a "Submit" button that opens a configurable link (default `https://intranet/Employees/Pages/advanced-People-Search.aspx`) in a new tab. Page owners can change only the link and the background image in the property pane. The web part reads no SharePoint data, so it needs no service, no PnPjs call and no provisioning. The rules (safe link, image fallback) are pure functions in `src/logic/peopleShare.ts`. The UI uses the Fluent UI 8 components already in the project and follows the design screenshot (`design/people-share-design.png`): a rounded card with an orange-to-black gradient, and a speech-bubble default image (`design/default-background.svg`) in place of the design's placeholder icon. Details: [research.md](./research.md).

## Technical Context

**Language/Version**: TypeScript ~5.3.3, React 17.0.1 (exact), Node.js 22 LTS

**Primary Dependencies**: SharePoint Framework 1.21.1 (gulp toolchain), `@fluentui/react` 8, `@microsoft/sp-property-pane`. No new dependency.

**Storage**: None. Two web part properties saved with the page ([data-model.md](./data-model.md)).

**Testing**: Jest 29 + ts-jest, React Testing Library 12 (`npm test`, `npm run test:coverage`)

**Target Platform**: SharePoint Online modern pages (Dev site first), current Edge and Chrome, desktop and mobile widths

**Project Type**: SPFx client-side web part inside the existing `business-apps` solution

**Performance Goals**: Section visible and readable within 2 s of page load (SC-004). The bundle stays small: no new libraries, and the default image is an inlined SVG.

**Constraints**: WCAG 2.1 AA (keyboard, focus, contrast, new-tab announced). No hardcoded URLs in code: the default link lives in the manifest's preconfigured properties. No data collected (FR-012).

**Scale/Scope**: One web part, 2 properties, 1 React component, 4 pure functions, about 2 test files

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

`.specify/memory/constitution.md` is still the unfilled template. These gates come from the project rules in `CLAUDE.md` instead.

| Gate (CLAUDE.md) | Pre-design | Post-design |
|------------------|------------|-------------|
| Pinned stack: SPFx 1.21.1, React 17.0.1, TS 5.3, gulp, no upgrades or Heft | Pass | Pass: no dependency change |
| Data access only through PnPjs in `src/services/` | N/A (no data) | Pass: no SharePoint call at all |
| No hardcoded URLs; site URLs come from Config list or property pane | Pass | Pass: link is a property; default in manifest `preconfiguredEntries` |
| Business rules as pure functions in `src/logic/`, values passed in | Pass | Pass: `peopleShare.ts`, no React/PnPjs imports, messages passed in |
| Tests: every logic function's allowed and blocked cases; component renders / empty / error | Pass | Pass: R-08 |
| Coverage of `src/logic` and `src/services` ≥ 80% | Pass | Pass: new logic file fully tested |
| No schema at runtime; provisioning script for new lists/columns | N/A | Pass: no list, no script needed; PR "Provisioning" section says "None" |
| Accessibility: labels, keyboard, no colour-only status | Pass | Pass: contract C-04, C-05 |
| Use existing UI components | Pass | Pass: Fluent UI `PrimaryButton` |
| Version bump on feature PR (minor) | Pass | Pass: 1.1.0.0 → 1.2.0.0, 0.1.0 → 0.2.0 (R-09) |
| Spec file in `docs/business-cycles/<cycle>.md` read before coding | **Note** | **Note**: this spec is in `spfx/specs/001-people-share/`. `/implement-spec` should be pointed at `spfx/specs/001-people-share/spec.md`, or a copy should be added as `docs/business-cycles/people-share.md`. See Complexity Tracking. |

No gate fails.

## Project Structure

### Documentation (this feature)

```text
specs/001-people-share/
├── spec.md
├── plan.md              # This file
├── research.md          # Phase 0
├── data-model.md        # Phase 1
├── quickstart.md        # Phase 1
├── contracts/
│   └── people-share-web-part.md
├── design/
│   ├── people-share-design.png     # design screenshot (source of the visual tokens, research R-10)
│   └── default-background.svg      # default image replacing the design's placeholder icon (R-07)
├── checklists/
│   └── requirements.md
└── tasks.md             # Phase 2 (/speckit-tasks, not created here)
```

### Source Code (`spfx/`)

```text
config/
├── config.json                      # + "people-share-web-part" bundle and PeopleShareWebPartStrings
└── package-solution.json            # version 1.2.0.0
package.json                         # version 0.2.0

src/
├── logic/
│   ├── peopleShare.ts               # getSafeDestinationUrl, shouldShowSubmit, validateDestinationUrl, resolveBackgroundSrc
│   └── peopleShare.test.ts
└── webparts/
    └── peopleShare/
        ├── PeopleShareWebPart.manifest.json   # preconfigured destinationUrl / backgroundImageUrl
        ├── PeopleShareWebPart.ts              # property pane, renders PeopleShare
        ├── loc/
        │   ├── en-us.js                       # fixed title, description, labels, messages
        │   └── mystrings.d.ts
        └── components/
            ├── IPeopleShareProps.ts
            ├── PeopleShare.tsx                # section, decorative <img>, PrimaryButton href
            ├── PeopleShare.module.scss        # layout, overlay, fallback colour, responsive, visually-hidden
            ├── PeopleShare.test.tsx
            └── defaultBackground.ts           # design/default-background.svg inlined as a data URI
```

**Structure Decision**: Follow the Announcements web part layout (`src/webparts/announcements/`) and its logic file pattern (`src/logic/announcements.ts`). No `src/services/` or `src/models/` file is added because there is no data. No `provisioning/` folder is added.

## Complexity Tracking

| Deviation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| Spec lives in `spfx/specs/001-people-share/` instead of `docs/business-cycles/` | It was made with Spec Kit, which writes to `specs/` | Moving it is a human decision about where specs live; flagged, not changed |
| Visual values come from a screenshot, not Figma | Only a screenshot of the design was supplied | Waiting for the Figma file would block the build; exact values can replace the R-10 tokens later without logic changes |
