# Provisioning template

Copy this folder to `provisioning/<feature>/` and edit only the **Definitions** section of `provision.ps1`. Then rewrite this README for the feature.

## What it creates
<List every list, library, column (internal name, type, indexed), group and Config item. These must match `docs/business-cycles/<cycle>.md`.>

The template itself defines one example list, `ExampleList`, with the columns `ExampleStatus` (Choice, indexed), `ExampleAmount` (Number) and `ExampleOwner` (User, indexed), and versioning turned on.

## How to run
Requirements: PowerShell 7.4+, the PnP.PowerShell module, and an Entra ID app registration for interactive sign-in.

```powershell
Install-Module PnP.PowerShell -Scope CurrentUser   # once
./provision.ps1 -SiteUrl "https://<tenant>.sharepoint.com/sites/<site>" -ClientId "<app-client-id>"
```

Run order: **Dev, then Test, then Prod.** On each site, run the script first, then upload the `.sppkg`.

The script is idempotent. Running it again only prints `[skipped]` lines. It never renames, deletes or changes the type of an existing list or column. If a column already exists with a different type, it stops with an error.

## How to verify
- [ ] The script ends with `Done.` and no errors.
- [ ] Each list exists, with versioning on where the spec needs it.
- [ ] Each column exists with the right internal name and type (List settings, then the column, then check `Field=` in the URL).
- [ ] Columns used in filters or sorts appear under List settings, then Indexed columns.
- [ ] Groups exist with the right members (members are added by hand).
- [ ] Config items exist with the right values.
- [ ] Running the script a second time reports only `[skipped]`.

## Permissions needed
- The person running it: Site Owner on the target site (Site Collection Admin if the script creates site groups and owners can't).
- The app registration: delegated SharePoint `AllSites.FullControl` (or `AllSites.Manage` if no groups are created). Sign-in is interactive, as that person.
