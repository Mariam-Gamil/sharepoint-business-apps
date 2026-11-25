# Announcements: provisioning

Creates the schema the Announcements web part reads. Rules and requirements are in [`../README.md`](../README.md).

Spec: [`docs/business-cycles/announcements.md`](../../docs/business-cycles/announcements.md) · Issue: #5

## What it creates
The list already exists on the portal. On a site where it exists, the script only adds what is missing.

| Kind | Name (internal) | Type / details | Indexed | Notes |
|------|-----------------|----------------|---------|-------|
| List | `BCT News & Announcements` | GenericList | | No versioning (the spec does not need history) |
| Column | `Title` | Built-in single line of text, required | | Not touched by the script |
| Column | `Category` | Choice, required: News, Organization, CMMI, ISO, Salary | | Options are set **only when the column is created**. Existing options are never changed. |
| Column | `Description` | Multiple lines of text, required | | Must be **plain text** (see "Check after the first run") |
| Column | `Featured` | Yes/No | yes | Homepage filter |
| Column | `Link` | Hyperlink | | |
| Column | `ImageURL` | Hyperlink, display name "Image URL" | | |
| Column | `ExpirationDate` | Date and time | | No effect in this version |
| Column | `SendChannelNotification` | Yes/No | | Read by the existing notification process, not by the web part |
| Column | `SendInMail` | Yes/No | | Read by the existing notification process, not by the web part |
| Index | `Created` | Built-in | yes | Homepage sort |

Changes from the template's helpers: `Ensure-Field` also supports the `Boolean` and `URL` types. It stops with an error, instead of creating a duplicate column, when a column with the same display name already exists under a different internal name. Column lookups go through `Find-Field`, which reads all of the list's columns and matches the internal name exactly. "Missing" therefore never depends on how `Get-PnPField` reports a not-found column, and any read error (sign-in, permission, throttling, server) stops the run. Existing columns that should be required but are not get a "manual fix needed" warning; the script never changes them. Category options are never checked or changed, because admins may rename or remove them. That protects the existing list if its internal names differ from the spec (spec decision DEC-03).

## How to run
```powershell
cd provisioning/announcements
./provision.ps1 -SiteUrl https://<tenant>.sharepoint.com/sites/<site> -ClientId <entra-app-id>
```
Run order: Dev, then Test, then Prod. On each site, run this script first, then upload the `.sppkg`.

## Verification checklist
- [ ] The run ends with `Done.`, no errors, and `Manual fixes needed: 0`. A "manual fix needed" warning means an existing column differs from the spec in a way the script must not change (for example Category or Description not required). Fix it by hand in List settings and run again.
- [ ] If the run stops with "internal name ... does not match", the existing list uses other internal names. Stop and update the spec (DEC-03). Do not rename columns.
- [ ] Every column in the table exists with the right internal name and type (List settings > column > `Field=` in the URL).
- [ ] `Featured` and `Created` appear under List settings > Indexed columns.
- [ ] Category, Title and Description are required.
- [ ] A second run prints only `skipped` lines.

### Check after the first run
- `Description` must be "Plain text" (List settings > Description > "Specify the type of text to allow"). `Add-PnPField -Type Note` is not documented as creating plain text, so check this. If it is rich text, switch it to plain text by hand. That is a setting change, not a retype.

## Permissions needed
- Person running the script: Site Owner on the target site (the script creates no groups and no permissions).
- Entra app registration: see "Entra app registration" in [`../README.md`](../README.md).
