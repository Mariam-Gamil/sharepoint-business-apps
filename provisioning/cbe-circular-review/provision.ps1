#Requires -Version 7.4
#Requires -Modules PnP.PowerShell
<#
.SYNOPSIS
    Read-only pre-flight check for the CBE Circular Review web part.

.DESCRIPTION
    The CBE Regulations library, its columns and its indexes belong to the .NET worker
    (docs/business-cycles/cbe-circular-review.md, DEC-03). This script creates and changes NOTHING.
    It checks that the library, every column the web part reads or writes, and the indexes on
    ReviewStatus and ProcessedAt exist with the expected types, and prints OK or MISSING for each.
    Running it twice gives the same result. It exits with code 1 when anything is missing.

    Claude Code writes this script but never runs it. The human runs it on Dev, then Test, then Prod,
    before uploading the package.

.PARAMETER SiteUrl
    Full URL of the site that holds the library, for example https://<tenant>.sharepoint.com/sites/<site>.

.PARAMETER ClientId
    Client ID of the Entra ID app registration used for interactive sign-in.

.PARAMETER LibraryTitle
    Title of the document library. Default: CBE Regulations (the web part's default).

.EXAMPLE
    ./provision.ps1 -SiteUrl https://<tenant>.sharepoint.com/sites/<site> -ClientId <entra-app-id>
#>
[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)]
    [ValidateNotNullOrEmpty()]
    [string] $SiteUrl,

    [Parameter(Mandatory = $true)]
    [ValidateNotNullOrEmpty()]
    [string] $ClientId,

    [ValidateNotNullOrEmpty()]
    [string] $LibraryTitle = 'CBE Regulations'
)

$ErrorActionPreference = 'Stop'

$script:OkCount = 0
$script:MissingCount = 0

function Write-Ok([string] $What) {
    $script:OkCount++
    Write-Host "  ok:      $What" -ForegroundColor Green
}

function Write-Missing([string] $What) {
    $script:MissingCount++
    Write-Host "  MISSING: $What" -ForegroundColor Red
}

# Columns from docs/business-cycles/cbe-circular-review.md. Types are SharePoint TypeAsString values.
# FileLeafRef and FileRef are built into every library and are not checked.
$columns = @(
    @{ Name = 'DocumentId';        Types = @('Text') },
    @{ Name = 'RegTitle';          Types = @('Note') },
    @{ Name = 'SummaryEn';         Types = @('Note') },
    @{ Name = 'EffectiveDate';     Types = @('DateTime') },
    @{ Name = 'RequiredActionsEn'; Types = @('Note') },
    @{ Name = 'SuggestedTeams';    Types = @('MultiChoice') },
    @{ Name = 'FinalTeams';        Types = @('MultiChoice'); Choices = @('Credit', 'Finance', 'Legal', 'Compliance', 'Operations', 'IT') },
    @{ Name = 'Reason';            Types = @('Note') },
    @{ Name = 'Confidence';        Types = @('Choice'); Choices = @('High', 'Medium', 'Low') },
    @{ Name = 'ReviewStatus';      Types = @('Choice'); Indexed = $true; Choices = @('Needs manual review', 'Awaiting review', 'Approved', 'Rejected', 'Emailed', 'Failed') },
    @{ Name = 'ReviewNote';        Types = @('Note') },
    @{ Name = 'ReviewedBy';        Types = @('User') },
    @{ Name = 'ReviewedAt';        Types = @('DateTime') },
    @{ Name = 'SourceUrl';         Types = @('Note') },
    @{ Name = 'FileSha256';        Types = @('Text') },
    @{ Name = 'ProcessedAt';       Types = @('DateTime'); Indexed = $true },
    @{ Name = 'FailureReason';     Types = @('Text', 'Note') }
)

Write-Host "Connecting to $SiteUrl ..."
Connect-PnPOnline -Url $SiteUrl -Interactive -ClientId $ClientId

Write-Host "Library: $LibraryTitle"
$list = Get-PnPList -Identity $LibraryTitle
if ($null -eq $list) {
    Write-Missing "library '$LibraryTitle'"
    Write-Host ''
    Write-Host "Done. OK: $($script:OkCount). Missing: $($script:MissingCount). The worker's setup must create the library first." -ForegroundColor Red
    exit 1
}
if ($list.BaseTemplate -ne 101) {
    Write-Missing "'$LibraryTitle' is not a document library (BaseTemplate $($list.BaseTemplate))"
} else {
    Write-Ok "library '$LibraryTitle'"
}

foreach ($column in $columns) {
    $field = Get-PnPField -List $LibraryTitle -Identity $column.Name -ErrorAction SilentlyContinue
    if ($null -eq $field) {
        Write-Missing "column '$($column.Name)' ($($column.Types -join ' or '))"
        continue
    }
    if ($column.Types -notcontains $field.TypeAsString) {
        Write-Missing "column '$($column.Name)' has type '$($field.TypeAsString)', expected $($column.Types -join ' or ')"
        continue
    }
    Write-Ok "column '$($column.Name)' ($($field.TypeAsString))"

    if ($column.ContainsKey('Choices')) {
        $existing = @($field.Choices)
        foreach ($choice in $column.Choices) {
            if ($existing -contains $choice) {
                Write-Ok "  choice '$choice' on '$($column.Name)'"
            } else {
                Write-Missing "  choice '$choice' on '$($column.Name)'"
            }
        }
    }

    if ($column.Indexed) {
        if ($field.Indexed) {
            Write-Ok "index on '$($column.Name)'"
        } else {
            Write-Missing "index on '$($column.Name)' (needed above 5,000 items; the worker's setup owns it)"
        }
    }
}

Write-Host ''
if ($script:MissingCount -gt 0) {
    Write-Host "Done. OK: $($script:OkCount). Missing: $($script:MissingCount). Fix these in the worker's setup before uploading the package." -ForegroundColor Red
    exit 1
}
Write-Host "Done. OK: $($script:OkCount). Missing: 0. Nothing was created or changed." -ForegroundColor Green
