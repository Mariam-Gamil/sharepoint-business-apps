# Quickstart: validate People Share

**Feature**: [spec.md](./spec.md) | **Contract**: [contracts/people-share-web-part.md](./contracts/people-share-web-part.md)

## Prerequisites

- Node.js 22 LTS (`node --version` starts with `v22`).
- Run all commands from `spfx/`.
- Access to the Dev site and the Dev test page (`https://<tenant>.sharepoint.com/sites/<dev-site>/SitePages/Test.aspx`) as a site owner.
- No provisioning script: People Share uses no lists.

## 1. Automated checks

```powershell
npm ci
```

```powershell
npm test
```

```powershell
npm run test:coverage
```

Expected: all tests pass, including `src/logic/peopleShare.test.ts` and `src/webparts/peopleShare/components/PeopleShare.test.tsx`. Coverage of `src/logic` and `src/services` stays at 80% or higher.

```powershell
gulp clean; gulp bundle --ship; gulp package-solution --ship
```

Expected: the build succeeds and `sharepoint/solution/business-apps.sppkg` contains the People Share web part. The solution version is 1.2.0.0.

## 2. Local run

```powershell
$env:NODE_OPTIONS = '--max-old-space-size=8192'; gulp serve
```

`gulp serve` opens the Dev site's hosted workbench (`config/serve.json` `initialPage`). Add **People Share** from the Advanced group. Stop `gulp serve` when finished.

The hosted workbench retires on Dec 1, 2026, and CLAUDE.md says test steps use the Dev test page. After that date, or for the PR's "How to test" section, open the Dev test page with `?debug=true&noredir=true&debugManifestsFile=https://localhost:4321/temp/build/manifests.js` instead, edit the page, and add the web part there.

## 3. Manual validation scenarios

| # | Steps | Expected (spec ref) |
|---|-------|---------------------|
| Q-01 | Add the web part, publish without changes. | Background image, title "People Share", the exact description and a "Submit" button are shown (US1-1, FR-001 to FR-004). |
| Q-02 | Select "Submit". | `https://intranet/Employees/Pages/advanced-People-Search.aspx` opens in a new tab; the test page stays open (US1-2, FR-005, FR-006). |
| Q-03 | Press Tab until "Submit" has focus, press Enter. | Visible focus outline; the link opens in a new tab (US1-3, FR-008). |
| Q-04 | Use a screen reader (Narrator) on the button. | Announced as "Submit" with "opens in a new tab"; the image is not announced (US1-4, FR-009, FR-010). |
| Q-05 | Edit the web part, set Submit link to another `https://` page, publish, select Submit. | The new page opens in a new tab (US2-2, FR-007). |
| Q-06 | Set Submit link to `javascript:alert(1)`. | The property pane shows "Enter a link that starts with http:// or https://."; after publish no Submit button is shown. |
| Q-07 | Clear Submit link, publish. | No Submit button; title and description still show; nothing broken (US2-3). |
| Q-08 | Set Background image URL to an image in a Dev site library, publish. | That image is shown behind the text (US2-4, FR-007a). |
| Q-09 | Set Background image URL to a broken URL, publish. | The default image is shown; text is readable (Edge Cases). |
| Q-10 | Open the property pane. | There are no fields for title, description or button label (US2-5, FR-007b). |
| Q-11 | Put the web part in a one-third column, then view on a phone width and at 200% zoom. | Text wraps, no cut-off text, no horizontal scroll, button visible (FR-011, Edge Cases). |
| Q-12 | Open the browser network tab and reload. | No request from the web part to SharePoint lists (FR-012). |
| Q-13 | Put a screenshot of the published web part next to `design/people-share-design.png`. | Same rounded card, orange-to-black gradient, text and white button at the bottom left; the speech-bubble image instead of the placeholder icon; "Submit" instead of "Primary CTA" (FR-001, SC-005). |
| Q-14 | Set Background image URL to a very light photo. View the web part in a one-third column, at phone width and at 200% zoom. | The title and description stay easy to read. Text contrast is at least 4.5:1, or 3:1 for the title (FR-010, SC-003). |
| Q-15 | Turn on a Windows contrast theme and reload. | Title, description and Submit stay readable, and the focus outline is visible (Edge Cases, SC-003). |
