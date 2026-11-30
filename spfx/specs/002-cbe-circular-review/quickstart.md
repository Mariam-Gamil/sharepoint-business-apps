# Quickstart: validate CBE Circular Review

## Prerequisites

- Node 22 LTS (`node --version` starts with v22), run from `spfx/`.
- Dev site with the worker's "CBE Regulations" library and at least: 3 items in Awaiting review (one with an Arabic `RegTitle`, one with empty `EffectiveDate`, one with HTML-looking text such as `<b>x</b>` in `SummaryEn`), 1 Approved, 1 Rejected.
- Two accounts: a reviewer (Contribute on the library) and a viewer (Read).
- The human has run `provisioning/cbe-circular-review/provision.ps1 -SiteUrl <dev> -ClientId <id>` and it reported the indexes on `ReviewStatus` and `ProcessedAt`, with no missing columns.

## Automated checks

```powershell
npm ci
npm test
npm run test:coverage   # src/services and src/logic ≥ 80%
gulp clean; gulp bundle --ship; gulp package-solution --ship
```

Expected: all tests pass. `sharepoint/solution/*.sppkg` is built with no errors.

Tests that must exist (see [contracts/logic.md](contracts/logic.md), [contracts/review-service.md](contracts/review-service.md)):
- Logic: every allowed and blocked case of `canDecide`, `validateApprove`, `validateReject`; exact key sets of both payloads; `parseRequiredActions`, `safeSourceUrl`, `statusFilterForTab`, `matchesSearch`.
- Service: select/filter/orderBy/top/expand arguments, mapping, empty result, 404 → ListNotFound, 412 → Conflict with reviewer name, update called with the ETag, Approve sends FinalTeams and Reject doesn't.
- Components: list with data, empty, and error states; panel read-only vs editable; validation messages; conflict path with a fake service.

## Manual test on the Dev test page

Run `gulp serve` from `spfx/` and add the web part to `https://<tenant>.sharepoint.com/sites/<dev-site>/SitePages/Test.aspx` with `?debug=true&noredir=true&debugManifestsFile=https://localhost:4321/temp/build/manifests.js`. Stop `gulp serve` when done.

1. Page opens on **Awaiting review**, newest first, counts on every tab. The Arabic title reads right to left.
2. Open a circular. All fields are shown. Empty effective date shows "Not stated". Required actions show as bullets. The HTML text shows literally. The PDF and CBE source links open in a new tab.
3. Untick all teams and press **Approve**: a validation message appears and nothing is saved.
4. Pick Compliance and IT, press **Approve**. The confirmation reads "Approve and notify Compliance, IT?". Confirm. The panel closes, a success message appears, and the counts update.
5. Open the item in the **Approved** tab: it's read-only and shows your name and the time. In the library's version history, only ReviewStatus, FinalTeams, ReviewNote, ReviewedBy and ReviewedAt changed.
6. Open another circular, press **Reject** with an empty note (blocked), add a note and reject. Status is Rejected and FinalTeams are unchanged in version history.
7. Open the same Awaiting review circular in two tabs. Approve it in tab 1, then approve in tab 2. Tab 2 shows "This circular was already reviewed by <you>", refreshes, and nothing is overwritten.
8. Sign in as the viewer: you can browse and open circulars, but see no Approve or Reject and can't edit teams or the note.
9. Narrow the window under 640 px: the details open full width. Tab through the panel: focus stays inside it, and Esc returns focus to the row.
10. Change the library title in the property pane to a wrong name: the page shows "List <title> not found. Run the provisioning script."
