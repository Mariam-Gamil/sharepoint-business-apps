# Data Model: People Share

**Feature**: [spec.md](./spec.md) | **Date**: 2026-11-26

People Share stores no business data. It reads no SharePoint list or library and writes nothing (FR-012). The only "data" is the web part's own settings, saved by SharePoint with the page.

## Entity: People Share settings (web part properties)

Saved in the web part property pane, per web part instance on a page.

| Property | Type | Set by | Default | Rules |
|----------|------|--------|---------|-------|
| `destinationUrl` | string | Page owner (property pane) | `https://intranet/Employees/Pages/advanced-People-Search.aspx` (manifest `preconfiguredEntries`) | Trimmed. Must start with `http://` or `https://` to be used (R-04). Empty or invalid → the "Submit" button is not shown. A non-empty invalid value shows a property pane message. Reachability is not checked. |
| `backgroundImageUrl` | string | Page owner (property pane) | empty | Trimmed. Empty → the bundled default image. If the image fails to load → the bundled default image (R-06). No format check beyond being used as an image source. |

## Fixed content (not settings)

Kept in `loc/en-us.js`. The page owner cannot change these (FR-007b).

| Key | Value |
|-----|-------|
| `Title` | People Share |
| `Description` | Speak up and share your ideas, suggestions or concerns through People Share that gives you the freedom and anonymity. |
| `SubmitLabel` | Submit |
| `OpensInNewTab` | (opens in a new tab) |
| `InvalidUrlMessage` | Enter a link that starts with http:// or https://. |

## Derived values (pure functions in `src/logic/peopleShare.ts`)

| Function | Input | Output | Rule |
|----------|-------|--------|------|
| `getSafeDestinationUrl` | `destinationUrl?: string` | `string \| undefined` | Trimmed URL when it starts with `http://` or `https://` (case-insensitive), else `undefined`. FR-005, FR-006, FR-007, User Story 2 scenario 3. |
| `shouldShowSubmit` | `destinationUrl?: string` | `boolean` | `true` only when `getSafeDestinationUrl` returns a URL. |
| `validateDestinationUrl` | `value: string` | `string` (error message or `''`) | `''` when empty (allowed, button hidden) or safe; the invalid-URL message otherwise. The message text is passed in, not hardcoded. |
| `resolveBackgroundSrc` | `backgroundImageUrl?: string`, `hasFailed: boolean`, `defaultSrc: string` | `string` | Trimmed URL unless empty or failed; otherwise `defaultSrc`. FR-001, FR-007a, Edge Cases. |

## State

There is no lifecycle or status. The component keeps one UI state value: `imageFailed: boolean`, set to `true` by the image `onError` event and reset when `backgroundImageUrl` changes.
