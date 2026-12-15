# Points Ledger: provisioning

Creates the shared list that the Mini Games web part (and later point sources) read and write. Rules and requirements are in [`../README.md`](../README.md).

Spec: [`docs/business-cycles/points-ledger.md`](../../docs/business-cycles/points-ledger.md) · Issue: #10

## What it creates

| Kind | Name (internal) | Type / details | Indexed | Notes |
|------|-----------------|----------------|---------|-------|
| List | `Points Ledger` (parameter `-ListTitle`) | GenericList | | No versioning, no attachments |
| Column | `Title` | Built-in single line of text, required | | Not touched by the script |
| Column | `Player` | Person, users only, required | yes | Totals filter on it |
| Column | `Source` | Choice, required: Mini Games, Daily Check-in | | Missing values are added; existing values are never removed |
| Column | `Activity` | Single line of text (255), required | yes | Tower Stack high-score query |
| Column | `Points` | Number, min 0, 0 decimals, required | | |
| Column | `ActivityDate` | Date only, required | | |
| Column | `ActivityKey` | Single line of text (255), required | yes, **unique values enforced** | The once-a-day guard |
| Column | `Details` | Multiple lines, plain text, optional | | JSON |
| Permission level | `Points Contributor` | ViewListItems, AddListItems, OpenItems, ViewVersions, ViewPages, Open, UseRemoteAPIs, BrowseUserInfo | | No edit, no delete |
| List permissions | Inheritance broken (site roles **not** copied) | Owners: Full Control. Members and Visitors: Points Contributor | | |
| List settings | Item-level permissions | Read: all items. Create and edit: only items the user created | | Read stays "all items": SharePoint does not allow "read own items" on a list with a unique-values column |

Changes from the template's helpers: every column is created from field XML (`Ensure-FieldFromXml`), because the spec needs users-only, date-only, min 0 and plain-text settings. New helpers are `Ensure-UniqueIndex`, `Ensure-Choice` (additive), `Ensure-RoleDefinition` and `Ensure-ListRole`. Existing columns, levels and roles are never changed. If an existing value differs from the spec, the script prints a "manual fix needed" warning.

## How to run

```powershell
cd provisioning/points-ledger
./provision.ps1 -SiteUrl https://<tenant>.sharepoint.com/sites/<site> -ClientId <entra-app-id>
```

Use `-ListTitle "<name>"` only if the web part's "Points list name" is set to something else.

Run order: Dev, then Test, then Prod. On each site, run this script first, then upload the `.sppkg`.

## Verification checklist

- [ ] The run ends with `Done.`, no errors, and `Manual fixes needed: 0`.
- [ ] A second run prints only `skipped` lines (`Created: 0`).
- [ ] Every column in the table exists with the right internal name and type (List settings > column > `Field=` in the URL).
- [ ] `Player`, `Activity` and `ActivityKey` appear under List settings > Indexed columns, and `ActivityKey` shows "Enforce unique values: Yes".
- [ ] List settings > Advanced settings: "Read all items" and "Create items and edit items that were created by the user".
- [ ] List settings > Permissions for this list: Owners have Full Control; Members and Visitors have Points Contributor only.
- [ ] As a member (not an owner): adding a row works; editing or deleting any row is refused.

## Adding a points source

Add its Source value to the `Ensure-Choice` line, for example `-Choices 'Mini Games', 'Daily Check-in', 'Quiz'`, and run the script again. No columns change. See "Adding a points source" in the business-cycle doc for the ActivityKey contract.

## Permissions needed

- Person running the script: Site Collection Administrator on the target site. Breaking inheritance and creating a permission level need more than Site Owner on some tenants.
- Entra app registration: see "Entra app registration" in [`../README.md`](../README.md).
