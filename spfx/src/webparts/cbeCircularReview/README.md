# CBE Circular Review web part

Lets a reviewer read the AI analysis of each CBE regulation circular in the worker-owned **CBE Regulations** library, set the Final teams, and approve or reject it. Spec: [`docs/business-cycles/cbe-circular-review.md`](../../../../docs/business-cycles/cbe-circular-review.md).

## Prerequisites
- Node.js 22 LTS (`node --version` starts with `v22`). SPFx 1.21.1 with gulp; run every command from `spfx/`.
- `npm ci` once.
- The library, columns and indexes exist on the site. Check them with the read-only script in [`provisioning/cbe-circular-review`](../../../../provisioning/cbe-circular-review/README.md).
- Reviewers need **Contribute** on the library. Viewers need **Read**.

## Local test against the real library (Dev test page)
1. Set `SPFX_SERVE_TENANT_DOMAIN` to your tenant host if it isn't set.
2. Run `gulp serve` in `spfx/`.
3. Open `https://<tenant>.sharepoint.com/sites/<dev-site>/SitePages/Test.aspx?debug=true&noredir=true&debugManifestsFile=https://localhost:4321/temp/build/manifests.js` and allow the debug scripts.
4. Edit the page, add **CBE Circular Review** (Advanced group) and set the properties below.
5. Stop `gulp serve` when you are done.

## Build the package
```powershell
gulp clean; gulp bundle --ship; gulp package-solution --ship
```
The package is `spfx/sharepoint/solution/business-apps.sppkg`.

## Deploy
1. Run the pre-flight check on the target site first (`provisioning/cbe-circular-review/provision.ps1`). It must end with `Missing: 0`.
2. Upload `business-apps.sppkg` to the tenant or site App Catalog and deploy it. It asks for no API permissions.
3. Add the app to the site if it is site-scoped.
4. Edit a page, add **CBE Circular Review**, and publish.

## Property pane
| Property | Default | Notes |
|---|---|---|
| Site URL | empty = this site | Full `https://` URL of a site on the same tenant that holds the library. |
| Library title | `CBE Regulations` | Required. A wrong title shows "List <title> not found. Run the provisioning script." |
| Items per page | `30` | Whole number 5–100. |

## Manual test script
1. Open the page: the **Awaiting review** tab is selected, newest first, with a count on every tab. Arabic titles read right to left.
2. Open a circular: all analysis fields are shown, required actions are bullets, the PDF and CBE source links open in a new tab.
3. Change the Final teams and press **Approve**. The confirmation names the teams; confirm. A success message appears, the item moves to **Approved**, and opening it shows your name and the time.
4. Open another circular, press **Reject** without a note (blocked), add a note and reject. It moves to **Rejected**. Its Final teams are unchanged in the version history.
5. Open the same Awaiting review circular in two tabs. Approve it in the first, then try to approve or reject it in the second: "This circular was already reviewed by <name>" appears and nothing is overwritten.
6. Sign in as a Read user: circulars open read-only, with no Approve or Reject.
