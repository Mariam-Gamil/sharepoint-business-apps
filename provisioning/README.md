# Provisioning

This folder holds the SharePoint schema for every feature: lists, libraries, columns, indexes, groups, permissions and starter Config items. Each feature that needs schema has its own folder, `provisioning/<feature>/`, with a `provision.ps1` (PnP PowerShell) and a `README.md`. Start a new one by copying [`_template/`](_template/).

The web part never creates schema at runtime. If a list is missing, the app shows "List <title> not found. Run the provisioning script."

## Rules
- **Idempotent.** Every step checks first and creates only what is missing. Running a script twice changes nothing and prints only `skipped` lines.
- **Additive only.** Scripts never rename, delete or change the type of a list or column. If a feature needs that, it gets a migration note in the commit instead, and the change is done by hand.
- **No hardcoded values.** No tenant, site URL, client ID, user or secret in any script. `-SiteUrl` and `-ClientId` are mandatory parameters with no defaults.
- **Names come from the spec.** Internal names, choices, indexes, versioning and groups come from `docs/business-cycles/<cycle>.md`. When a script changes, the spec is updated in the same commit.
- **Claude Code never runs the scripts.** It writes them only. A human runs them on Dev, then Test, then Prod.

## How to run a script
```powershell
cd provisioning/<feature>
./provision.ps1 -SiteUrl https://<tenant>.sharepoint.com/sites/<site> -ClientId <entra-app-id>
```
A browser window opens for interactive sign-in. Read the `created` / `skipped` lines and the final `Done.` summary.

## Run order for a release
For each site (Dev, then Test, then Prod):
1. Run every new or changed `provision.ps1` on the target site.
2. Check the run with the checklist below.
3. Then upload the `.sppkg` to the app catalog and update the app.

## Requirements
| Item | Requirement | Verified? |
|------|-------------|-----------|
| PowerShell | 7.4.0 or later (`pwsh`), not Windows PowerShell 5.1 | Yes, from the PnP PowerShell installation docs. The script has `#Requires -Version 7.4`. |
| PnP.PowerShell | Stable module: `Install-Module PnP.PowerShell -Scope CurrentUser` | Install command verified from the docs. **Minimum module version not verified**: the docs do not state one, so `#Requires -Modules PnP.PowerShell` has no version. |
| Sign-in | `Connect-PnPOnline -Url <url> -Interactive -ClientId <id>` | Yes, from the `Connect-PnPOnline` docs. Since September 9, 2024 you must use your own Entra ID app registration (the docs point to `Register-PnPEntraIDApp`). |

Neither `pwsh`, PnP.PowerShell nor PSScriptAnalyzer was installed on the machine where the template was written, so `Get-Help -Full` was not available. Parameters were checked against the official docs at https://pnp.github.io/powershell/ instead.

### Cmdlet details not verified
These are used in `_template/provision.ps1` but the docs do not confirm them. Check them on the first Dev run:
- `Get-PnPField -List -Identity` when the column does not exist: the template assumes it returns nothing with `-ErrorAction SilentlyContinue`. The docs don't say whether it errors or returns `$null`.
- `Get-PnPGroup -Identity` when the group does not exist: same assumption.
- `Get-PnPList -Identity` when the list does not exist: the docs say "nothing will be returned". The template treats that as `$null`.
- `Get-PnPGroupPermissions`: the template reads `.Name` from each returned item. The docs don't describe the return type.
- `Set-PnPField -Values @{ Indexed = $true }` to add an index: `-Values` is documented as a hashtable of properties, but there is no `Indexed` example.
- `Add-PnPFieldFromXml` for Lookup columns: the cmdlet is documented, but the Lookup field XML (`List`, `ShowField`) is standard SharePoint field XML, not from the PnP docs. `Add-PnPField` has no lookup parameters.
- `Get-PnPProperty` to read a list's `RoleAssignments`, `Member` and `RoleDefinitionBindings`: not checked against the docs.
- `Set-PnPGroupPermissions -List`: documented, but whether it breaks permission inheritance on the list is not stated. The template assumes it does.
- `New-PnPGroup -Title -Description`: verified. There is no `New-PnPSiteGroup` in the docs.

## Entra app registration
TODO (owner to fill in): app name, who owns it, the API permissions it needs (and whether admin consent is required), the redirect URI, and where the client ID is kept for Dev, Test and Prod. Do not commit the client ID.

## How to verify a run
- [ ] The script ends with `Done.` and no red errors.
- [ ] Every list, column, index, group and Config item in the feature README exists on the site.
- [ ] Column internal names match the spec (List settings > column > `Field=` in the URL).
- [ ] Indexed columns appear under List settings > Indexed columns.
- [ ] Versioning is on where the spec needs history.
- [ ] Groups have the right permission level on the right scope.
- [ ] Running the script a second time prints only `skipped` lines.
- [ ] The web part loads on the site without a "List ... not found" message.
