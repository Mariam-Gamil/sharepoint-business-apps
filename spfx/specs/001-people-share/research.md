# Research: People Share

**Feature**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md) | **Date**: 2026-11-26

The user asked to use the project's existing tech stack. The Technical Context therefore had no open unknowns. This file records the design decisions, and each one follows the patterns already in the repo (mainly the Announcements web part).

## R-01: Delivery as a new SPFx web part in the existing solution

- **Decision**: Add a new client-side web part `PeopleShareWebPart` to the existing `business-apps` solution, in `src/webparts/peopleShare/`, registered in `config/config.json` next to `announcements-web-part`.
- **Rationale**: The stack is pinned (SPFx 1.21.1, React 17.0.1, gulp). One `.sppkg` already ships the other web parts, so page owners get People Share from the same package.
- **Alternatives considered**: A separate SPFx solution (rejected: a second package to deploy and version for one static section). A SharePoint "Text + Image + Button" built-in layout (rejected: it cannot open the link in a new tab reliably, and the design needs a custom layout).

## R-02: No SharePoint data, no service, no provisioning

- **Decision**: The web part reads no list or library. There is no service class, no PnPjs call, and no `provisioning/` script. `getSP()` is not called because nothing uses it.
- **Rationale**: The spec says the section is static (Assumptions) and collects no data (FR-012). The settings live in the property pane, which CLAUDE.md allows for "site URLs".
- **Alternatives considered**: Storing the link in the Config list (rejected: the spec makes the page owner set it on the section itself, User Story 2; a Config list adds a list dependency and a provisioning step for one value).

## R-03: Which values are settings, and where they live

- **Decision**: Two property pane fields: `destinationUrl` (default `https://intranet/Employees/Pages/advanced-People-Search.aspx`, set in the manifest `preconfiguredEntries`) and `backgroundImageUrl` (default empty, which means the bundled default image). Title, description and button label are fixed strings in `loc/en-us.js`, and they are not property pane fields.
- **Rationale**: This matches the clarification (only link and image can change, FR-007, FR-007a, FR-007b). Putting the default URL in the manifest instead of the code keeps it out of `src/logic/` and makes each environment's value a page setting, which fits the "no hardcoded URLs" rule.
- **Alternatives considered**: A hardcoded constant for the link (rejected: CLAUDE.md, and FR-007 needs a different link per environment).

## R-04: Destination URL safety check

- **Decision**: A pure function `getSafeDestinationUrl(url)` in `src/logic/peopleShare.ts` returns the trimmed URL only when it starts with `http://` or `https://`, otherwise `undefined`. When it is `undefined`, the "Submit" button is not rendered (spec User Story 2, scenario 3). The property pane shows a message for a non-empty value that fails the check.
- **Rationale**: The value comes from a page owner and goes into an `href`. Allowing `javascript:` or other schemes would be a script injection risk. An empty or invalid link must not show a broken button.
- **Alternatives considered**: No check, like Announcements' View All URL (rejected: this link opens on every employee's click, so a simple scheme check costs little). A full URL parser with reachability check (rejected: the spec says reachability is not checked).

## R-05: Opening in a new tab, accessibly

- **Decision**: Render the button as Fluent UI `PrimaryButton` with `href`, `target="_blank"` and `rel="noopener noreferrer"`. The visible label is "Submit". A visually hidden text "(opens in a new tab)" is joined to the accessible name with `aria-describedby`.
- **Rationale**: `@fluentui/react` 8 is already a dependency and used by Announcements ("use the UI components already in the project"). A `PrimaryButton` with `href` renders a real `<a>`, so Enter works and the browser handles new tabs. `rel="noopener noreferrer"` matches `AnnouncementCard.tsx`. Keeping "Submit" as the visible name and adding a description meets FR-009 without changing the label.
- **Alternatives considered**: `window.open` in an `onClick` (rejected: popup blockers, and no real link for middle-click or the screen reader's link list). `aria-label="Submit (opens in a new tab)"` (acceptable, but `aria-describedby` keeps the visible label and the accessible name identical, which helps voice control users).

## R-06: Background image and its fallback

- **Decision**: Draw the background as a decorative `<img alt="" aria-hidden="true">` absolutely positioned behind the text, with `object-fit: cover`. On `onError`, switch to the bundled default image. Behind the image is the design's orange-to-black gradient, and an overlay keeps text contrast at WCAG 2.1 AA (tokens in R-10). A pure function `resolveBackgroundSrc(url, hasFailed, defaultSrc)` picks the source (same shape as `resolveImageSrc` in `src/logic/announcements.ts`).
- **Rationale**: A CSS `background-image` cannot tell us when the image fails, so it cannot fall back (Edge Cases). An `<img>` with `onError` can, and it is easy to test with React Testing Library.
- **Alternatives considered**: CSS `background-image` with a fallback colour only (rejected: no way to swap to the default image on failure).

## R-07: Default image (replaces the design's placeholder icon)

- **Decision**: The default background is `specs/001-people-share/design/default-background.svg`: two outlined speech bubbles (one with a lightbulb for ideas, one with three dots for speaking up) in 50% white on a transparent 300×400 canvas, so the card gradient shows through. It is inlined as an SVG data URI in `components/defaultBackground.ts`, the same pattern as `announcements/components/defaultImage.ts`.
- **Rationale**: The design (`design/people-share-design.png`) shows a generic "broken image" placeholder; the owner asked for a real image instead (2026-11-26). Speech bubbles fit "speak up and share your ideas". A transparent SVG keeps the design's gradient, scales to any card size, and needs no asset loader or network call.
- **Alternatives considered**: A stock photo (rejected: licensing, bundle size, and it fights the gradient). A PNG asset in `peopleShare/assets/` (rejected: does not scale cleanly and needs the asset loader).

## R-10: Visual design tokens (from the design screenshot)

- **Decision**: Layers from back to front: (1) card background `linear-gradient(180deg, #FF7A00 0%, #000000 100%)`, also the fallback when no image loads; (2) the image, `object-fit: cover`; (3) a contrast overlay `linear-gradient(180deg, rgba(255,122,0,.55) 0%, rgba(0,0,0,.35) 45%, rgba(0,0,0,.9) 75%, #000 100%)`; (4) the text block at the bottom left with 24 px padding. Card: `border-radius: 16px`, `overflow: hidden`, `min-height: 400px`, fills its column width. Title: white, 26 px, semibold (600). Description: white, 13 px, line height 1.45. Button: white background, black text, 14 px, `border-radius: 4px`, min width 138 px, focus outline 2 px white with 3 px offset. Font: the SharePoint theme font (Segoe UI); the design's font is close enough.
- **Rationale**: Measured from the screenshot and checked in a side-by-side preview on 2026-11-26. The overlay keeps white text over a custom photo at WCAG AA contrast, because the text sits on the 75–100% band, which is at least 90% black.
- **Alternatives considered**: Theme colours from the SharePoint theme (rejected: the design uses a fixed brand orange). If the Figma file is shared later, its exact values replace these.

## R-08: Tests

- **Decision**: `src/logic/peopleShare.test.ts` covers every allowed and blocked case of `getSafeDestinationUrl` and `resolveBackgroundSrc`. `src/webparts/peopleShare/components/PeopleShare.test.tsx` covers: renders the fixed text, the link opens in a new tab with `rel`, keyboard focus reaches the link, the button is hidden when the link is empty or unsafe, the image falls back on error, and the image is decorative.
- **Rationale**: CLAUDE.md: every `src/logic/` function gets allowed and blocked cases; component tests cover "renders with data, empty state and error state". Here the "empty state" is an empty link and the "error state" is a failed image, since no data is loaded.
- **Alternatives considered**: Snapshot tests (rejected: CLAUDE.md forbids them for logic and they do not prove behaviour).

## R-09: Version bump

- **Decision**: New feature, so a minor bump: `config/package-solution.json` `solution.version` and `features[].version` 1.1.0.0 → 1.2.0.0, and `package.json` 0.1.0 → 0.2.0.
- **Rationale**: CLAUDE.md rule 7.
- **Alternatives considered**: None.
