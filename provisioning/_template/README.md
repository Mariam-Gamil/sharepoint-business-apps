# <Feature name>: provisioning

Copy this folder to `provisioning/<feature>/`, edit the Definitions section of `provision.ps1`, and rewrite this README for the feature. Rules and requirements are in [`../README.md`](../README.md).

Spec: `docs/business-cycles/<cycle>.md`

## What it creates
| Kind | Name (internal) | Type / details | Indexed | Notes |
|------|-----------------|----------------|---------|-------|
| List | `<ListTitle>` | GenericList, versioning on | | |
| Column | `<ListTitle>/<InternalName>` | Choice: `A`, `B` | yes | used in filters |
| Group | `<Group name>` | `<Role>` on `<ListTitle>` | | members added by hand |
| Config item | `<Title>` | `Value = <value>` | | starter value, never overwritten |

## How to run
```powershell
./provision.ps1 -SiteUrl https://<tenant>.sharepoint.com/sites/<site> -ClientId <entra-app-id>
```
Run order: Dev, then Test, then Prod. On each site, run this script first, then upload the `.sppkg`.

## Verification checklist
- [ ] The run ends with `Done.` and no errors.
- [ ] Every row in "What it creates" exists on the site.
- [ ] Column internal names match the spec (List settings > column > `Field=` in the URL).
- [ ] Indexed columns appear under List settings > Indexed columns.
- [ ] Versioning is on where the table says so.
- [ ] Groups have the right permission level on the right scope.
- [ ] A second run prints only `skipped` lines.

## Permissions needed
- Person running the script: <TODO: for example Site Owner, or Site Collection Admin if it creates groups>
- Entra app registration: see "Entra app registration" in [`../README.md`](../README.md).
