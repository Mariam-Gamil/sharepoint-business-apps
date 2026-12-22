# CBE Circular Review: pre-flight check

Spec: [`docs/business-cycles/cbe-circular-review.md`](../../docs/business-cycles/cbe-circular-review.md)

The CBE Regulations library, its columns and its indexes belong to the .NET worker (DEC-03). So this script is **read-only**: it creates nothing and changes nothing. It checks that everything the web part needs exists, so you find problems before you upload the package.

## What it checks
| Kind | Name (internal) | Expected | Notes |
|------|-----------------|----------|-------|
| Library | `CBE Regulations` (or `-LibraryTitle`) | Document library | |
| Column | `DocumentId`, `FileSha256` | Text | |
| Column | `RegTitle`, `SummaryEn`, `RequiredActionsEn`, `Reason`, `ReviewNote`, `SourceUrl` | Note (multiple lines) | |
| Column | `FailureReason` | Text or Note | |
| Column | `EffectiveDate`, `ReviewedAt` | DateTime | |
| Column | `ProcessedAt` | DateTime, **indexed** | sort key |
| Column | `SuggestedTeams` | MultiChoice | |
| Column | `FinalTeams` | MultiChoice with Credit, Finance, Legal, Compliance, Operations, IT | written on Approve |
| Column | `Confidence` | Choice with High, Medium, Low | |
| Column | `ReviewStatus` | Choice with Needs manual review, Awaiting review, Approved, Rejected, Emailed, Failed, **indexed** | filter column |
| Column | `ReviewedBy` | User | written on decisions |

## How to run
```powershell
./provision.ps1 -SiteUrl https://<tenant>.sharepoint.com/sites/<site> -ClientId <entra-app-id>
```
Add `-LibraryTitle '<title>'` if the library has a different title. Run order: Dev, then Test, then Prod. On each site, run this check first, then upload the `.sppkg`.

## Verification checklist
- [ ] The run ends with `Done. ... Missing: 0. Nothing was created or changed.`
- [ ] Any `MISSING` line is fixed in the worker's setup, not by hand in this repo.
- [ ] A second run prints the same result (the script changes nothing).

## Permissions needed
- Person running the script: Read on the library is enough (the script only reads). Reviewers need Contribute on the library to approve or reject; viewers need Read.
- Entra app registration: see "Entra app registration" in [`../README.md`](../README.md).
