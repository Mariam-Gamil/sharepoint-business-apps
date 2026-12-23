#Requires -Version 7.4
#Requires -Modules PnP.PowerShell
<#
.SYNOPSIS
    Provisioning for the Points Ledger (issue #10): the shared "Points Ledger" list, its columns,
    the index on Player, the unique index on ActivityKey, the "Points Contributor" permission level,
    and the list's permissions. Spec: docs/business-cycles/points-ledger.md.
    Based on provisioning/_template/provision.ps1. The helpers for XML columns, unique indexes, choices,
    role definitions and list permissions are added here.

.DESCRIPTION
    Rules (CLAUDE.md, "Provisioning"):
      - Idempotent: every helper checks first and creates only what is missing. A second run changes nothing.
      - Additive only: nothing is renamed, deleted or retyped. If an existing column has a different type,
        the script stops with an error. Write a migration note instead.
      - No tenant, site URL, client ID, user or secret is hardcoded.
      - Internal names come from docs/business-cycles/points-ledger.md.
    Claude Code writes these scripts but never runs them. The human runs them on Dev, then Test, then Prod.

.PARAMETER SiteUrl
    Full URL of the target site, for example https://<tenant>.sharepoint.com/sites/<site>.

.PARAMETER ClientId
    Client ID of the Entra ID app registration used for interactive sign-in.

.PARAMETER ListTitle
    Title of the ledger list. Default "Points Ledger". Must match the web part's "Points list name".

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
    [string] $ListTitle = 'Points Ledger'
)

$ErrorActionPreference = 'Stop'

# ===========================================================================
# Helpers. Each one checks first, creates only if missing, and prints
# "created" or "skipped".
# ===========================================================================

$script:CreatedCount = 0
$script:SkippedCount = 0
$script:WarningCount = 0

function Write-Created([string] $What) {
    $script:CreatedCount++
    Write-Host "  created: $What" -ForegroundColor Green
}

function Write-Skipped([string] $What) {
    $script:SkippedCount++
    Write-Host "  skipped: $What (already exists)" -ForegroundColor DarkGray
}

function Write-ManualFix([string] $What) {
    # Something the spec needs but this script must not change. An admin fixes it by hand.
    $script:WarningCount++
    Write-Warning "  manual fix needed: $What"
}

function Find-Field {
    # Returns the column whose internal name is exactly $Identity, or $null when the list has none.
    # Reads all of the list's columns, so "missing" never depends on how Get-PnPField reports a not-found column.
    param(
        [Parameter(Mandatory = $true)] [string] $List,
        [Parameter(Mandatory = $true)] [string] $Identity
    )
    $all = @(Get-PnPField -List $List -ErrorAction Stop)
    $match = @($all | Where-Object { $_.InternalName -ceq $Identity })
    if ($match.Count -eq 0) {
        return $null
    }
    return $match[0]
}

function Ensure-List {
    param(
        [Parameter(Mandatory = $true)] [string] $Title
    )
    # Newer PnP.PowerShell versions throw "List ... does not exist" for Get-PnPList -Identity instead of
    # returning $null. Read all lists and match the title, so "missing" is never an error and any other
    # read error (sign-in, permission, throttling) still stops the script.
    $list = @(Get-PnPList -ErrorAction Stop | Where-Object { $_.Title -eq $Title }) | Select-Object -First 1
    if ($null -eq $list) {
        New-PnPList -Title $Title -Template GenericList | Out-Null
        Write-Created "list '$Title' (GenericList)"
        return
    }
    Write-Skipped "list '$Title'"
}

function Ensure-FieldFromXml {
    # Creates a column from field XML when it is missing. Used for every column here, because the spec needs
    # settings Add-PnPField does not expose (users only, date only, min 0, 0 decimals, plain text).
    param(
        [Parameter(Mandatory = $true)] [string] $List,
        [Parameter(Mandatory = $true)] [string] $InternalName,
        [Parameter(Mandatory = $true)] [string] $Type,
        [Parameter(Mandatory = $true)] [string] $FieldXml
    )
    $existing = Find-Field -List $List -Identity $InternalName
    if ($null -ne $existing) {
        if ($existing.TypeAsString -ne $Type) {
            throw "Column '$List/$InternalName' exists as '$($existing.TypeAsString)' but the spec says '$Type'. This script never retypes a column. Write a migration note instead."
        }
        Write-Skipped "column '$List/$InternalName' ($Type)"
        return
    }
    $sameTitle = @(Get-PnPField -List $List | Where-Object { $_.Title -eq $InternalName -and $_.InternalName -ne $InternalName })
    if ($sameTitle.Count -gt 0) {
        throw "List '$List' already has a column '$InternalName' with internal name '$($sameTitle[0].InternalName)'. Creating it would add a duplicate column. Check the spec before running again."
    }
    Add-PnPFieldFromXml -List $List -FieldXml $FieldXml | Out-Null
    Write-Created "column '$List/$InternalName' ($Type)"
}

function New-FieldXml {
    # Builds <Field .../> with a fresh ID. $Extra holds extra attributes; $Inner holds child elements (choices).
    param(
        [Parameter(Mandatory = $true)] [string] $Type,
        [Parameter(Mandatory = $true)] [string] $InternalName,
        [hashtable] $Extra = @{},
        [string] $Inner = ''
    )
    $esc = { param($s) [System.Security.SecurityElement]::Escape([string] $s) }
    $attrs = "Type=`"$Type`" ID=`"{$([guid]::NewGuid())}`" Name=`"$(& $esc $InternalName)`" StaticName=`"$(& $esc $InternalName)`" DisplayName=`"$(& $esc $InternalName)`" Required=`"TRUE`""
    foreach ($key in $Extra.Keys) {
        $attrs += " $key=`"$(& $esc $Extra[$key])`""
    }
    if ($Inner) {
        return "<Field $attrs>$Inner</Field>"
    }
    return "<Field $attrs />"
}

function Ensure-Choice {
    # Additive: adds missing values to a Choice column. Existing values are never removed or reordered.
    param(
        [Parameter(Mandatory = $true)] [string] $List,
        [Parameter(Mandatory = $true)] [string] $InternalName,
        [Parameter(Mandatory = $true)] [string[]] $Choices
    )
    $field = Find-Field -List $List -Identity $InternalName
    if ($null -eq $field) {
        throw "Cannot add choices to '$List/$InternalName': the column does not exist."
    }
    $ctx = Get-PnPContext
    # Objects from the pipeline are wrapped in a PSObject; CSOM needs the real client object underneath.
    $base = $field.PSObject.BaseObject
    if ($base -is [Microsoft.SharePoint.Client.FieldChoice]) {
        $choiceField = $base
    } else {
        $castTo = [Microsoft.SharePoint.Client.ClientRuntimeContext].GetMethod('CastTo').MakeGenericMethod([Microsoft.SharePoint.Client.FieldChoice])
        $choiceField = $castTo.Invoke($ctx, [object[]] @([Microsoft.SharePoint.Client.ClientObject] $base))
    }
    $ctx.Load($choiceField)
    $ctx.ExecuteQuery()
    $current = @($choiceField.Choices)
    $missing = @($Choices | Where-Object { $current -notcontains $_ })
    if ($missing.Count -eq 0) {
        Write-Skipped "choices $($Choices -join ', ') on '$List/$InternalName'"
        return
    }
    $choiceField.Choices = [string[]] ($current + $missing)
    $choiceField.Update()
    $ctx.ExecuteQuery()
    Write-Created "choices $($missing -join ', ') on '$List/$InternalName'"
}

function Ensure-Index {
    param(
        [Parameter(Mandatory = $true)] [string] $List,
        [Parameter(Mandatory = $true)] [string] $InternalName
    )
    $field = Find-Field -List $List -Identity $InternalName
    if ($null -eq $field) {
        throw "Cannot index '$List/$InternalName': the column does not exist."
    }
    if ($field.Indexed) {
        Write-Skipped "index on '$List/$InternalName'"
        return
    }
    Set-PnPField -List $List -Identity $InternalName -Values @{ Indexed = $true } | Out-Null
    Write-Created "index on '$List/$InternalName'"
}

function Ensure-UniqueIndex {
    # SharePoint enforces unique values only on an indexed column, so the index comes first.
    param(
        [Parameter(Mandatory = $true)] [string] $List,
        [Parameter(Mandatory = $true)] [string] $InternalName
    )
    Ensure-Index -List $List -InternalName $InternalName
    $field = Find-Field -List $List -Identity $InternalName
    if ($field.EnforceUniqueValues) {
        Write-Skipped "unique values on '$List/$InternalName'"
        return
    }
    try {
        Set-PnPField -List $List -Identity $InternalName -Values @{ EnforceUniqueValues = $true } | Out-Null
    } catch {
        throw "Could not enforce unique values on '$List/$InternalName'. The list may already contain duplicate values. Remove the duplicates by hand, then run again. Error: $($_.Exception.Message)"
    }
    Write-Created "unique values on '$List/$InternalName'"
}

function Ensure-RoleDefinition {
    param(
        [Parameter(Mandatory = $true)] [string] $Name,
        [Parameter(Mandatory = $true)] [string] $Description,
        [Parameter(Mandatory = $true)] [Microsoft.SharePoint.Client.PermissionKind[]] $Include
    )
    $existing = @(Get-PnPRoleDefinition | Where-Object { $_.Name -eq $Name })
    if ($existing.Count -gt 0) {
        Write-Skipped "permission level '$Name'"
        # The script never changes an existing level. Warn when it can edit or delete.
        $perms = $existing[0].BasePermissions
        foreach ($kind in @('EditListItems', 'DeleteListItems')) {
            if ($perms.Has([Microsoft.SharePoint.Client.PermissionKind]::$kind)) {
                Write-ManualFix "permission level '$Name' includes $kind. Remove it in Site settings > Site permissions > Permission levels."
            }
        }
        return
    }
    Add-PnPRoleDefinition -RoleName $Name -Description $Description -Include $Include | Out-Null
    Write-Created "permission level '$Name'"
}

function Ensure-ListRole {
    # Grants $Role on the list to a group, unless the group already has it.
    param(
        [Parameter(Mandatory = $true)] [string] $List,
        [Parameter(Mandatory = $true)] [string] $GroupName,
        [Parameter(Mandatory = $true)] [string] $Role
    )
    $listObj = Get-PnPList -Identity $List
    $assignments = Get-PnPProperty -ClientObject $listObj -Property RoleAssignments
    foreach ($assignment in $assignments) {
        $member = Get-PnPProperty -ClientObject $assignment -Property Member
        if ($member.Title -ne $GroupName) { continue }
        $bindings = @(Get-PnPProperty -ClientObject $assignment -Property RoleDefinitionBindings | ForEach-Object { $_.Name })
        if ($bindings -contains $Role) {
            Write-Skipped "role '$Role' for '$GroupName' on list '$List'"
            $others = @($bindings | Where-Object { $_ -ne $Role -and $_ -ne 'Limited Access' })
            if ($others.Count -gt 0 -and $Role -ne $script:FullControlName) {
                Write-ManualFix "'$GroupName' also has '$($others -join ', ')' on list '$List'. Players must only add and view. Remove the extra role in the list's permissions."
            }
            return
        }
    }
    Set-PnPListPermission -Identity $List -Group $GroupName -AddRole $Role | Out-Null
    Write-Created "role '$Role' for '$GroupName' on list '$List'"
}

# ===========================================================================
# Connect
# ===========================================================================

Write-Host "Connecting to $SiteUrl ..."
Connect-PnPOnline -Url $SiteUrl -Interactive -ClientId $ClientId

# ===========================================================================
# Definitions. Names must match docs/business-cycles/points-ledger.md.
# ===========================================================================

Write-Host "List: $ListTitle"
Ensure-List -Title $ListTitle

# Title is built in and already required.
Ensure-FieldFromXml -List $ListTitle -InternalName 'Player' -Type 'User' `
    -FieldXml (New-FieldXml -Type 'User' -InternalName 'Player' -Extra @{ UserSelectionMode = 'PeopleOnly'; ShowField = 'ImnName' })
Ensure-FieldFromXml -List $ListTitle -InternalName 'Source' -Type 'Choice' `
    -FieldXml (New-FieldXml -Type 'Choice' -InternalName 'Source' -Extra @{ Format = 'Dropdown'; FillInChoice = 'FALSE' } `
        -Inner '<CHOICES><CHOICE>Mini Games</CHOICE><CHOICE>Daily Check-in</CHOICE></CHOICES>')
Ensure-Choice -List $ListTitle -InternalName 'Source' -Choices 'Mini Games', 'Daily Check-in'
Ensure-FieldFromXml -List $ListTitle -InternalName 'Activity' -Type 'Text' `
    -FieldXml (New-FieldXml -Type 'Text' -InternalName 'Activity' -Extra @{ MaxLength = '255' })
Ensure-FieldFromXml -List $ListTitle -InternalName 'Points' -Type 'Number' `
    -FieldXml (New-FieldXml -Type 'Number' -InternalName 'Points' -Extra @{ Min = '0'; Decimals = '0' })
Ensure-FieldFromXml -List $ListTitle -InternalName 'ActivityDate' -Type 'DateTime' `
    -FieldXml (New-FieldXml -Type 'DateTime' -InternalName 'ActivityDate' -Extra @{ Format = 'DateOnly' })
Ensure-FieldFromXml -List $ListTitle -InternalName 'ActivityKey' -Type 'Text' `
    -FieldXml (New-FieldXml -Type 'Text' -InternalName 'ActivityKey' -Extra @{ MaxLength = '255' })
# Details is the only optional column: build its XML with Required FALSE.
$detailsXml = (New-FieldXml -Type 'Note' -InternalName 'Details' -Extra @{ RichText = 'FALSE'; NumLines = '6' }) -replace 'Required="TRUE"', 'Required="FALSE"'
Ensure-FieldFromXml -List $ListTitle -InternalName 'Details' -Type 'Note' -FieldXml $detailsXml

# Totals filter on Player; the once-a-day check filters on ActivityKey; Tower Stack high scores filter on Activity.
Ensure-Index       -List $ListTitle -InternalName 'Player'
Ensure-Index       -List $ListTitle -InternalName 'Activity'
Ensure-UniqueIndex -List $ListTitle -InternalName 'ActivityKey'

# List settings: no attachments; item-level create and edit limited to the user's own rows.
# Read access stays "all items": SharePoint does not allow "read own items only" on a list with a
# unique-values column, and the unique ActivityKey is the once-a-day guard (FR-011). The web part shows
# only the current user's totals; Tower Stack's high-score display uses the existing all-items read access.
# Decision 2026-12-10, see docs/business-cycles/points-ledger.md.
$list = Get-PnPList -Identity $ListTitle -Includes ReadSecurity, WriteSecurity, EnableAttachments, HasUniqueRoleAssignments
if ($list.EnableAttachments) {
    Set-PnPList -Identity $ListTitle -EnableAttachments $false | Out-Null
    Write-Created "attachments off on '$ListTitle'"
} else {
    Write-Skipped "attachments off on '$ListTitle'"
}
if ($list.WriteSecurity -ne 2) {
    # 2 = create and edit only own items (SharePoint's value). Cast by number: the enum names differ
    # between PnP.PowerShell versions.
    Set-PnPList -Identity $ListTitle -WriteSecurity ([PnP.PowerShell.Commands.Enums.ListWriteSecurity] 2) | Out-Null
    Write-Created "item-level edit limited to own items on '$ListTitle'"
} else {
    Write-Skipped "item-level edit limited to own items on '$ListTitle'"
}

# Permission level: view and add, no edit or delete. UseRemoteAPIs is needed for the web part's REST calls.
$ContributorRole = 'Points Contributor'
Ensure-RoleDefinition -Name $ContributorRole -Description 'Add items and view Points Ledger rows. No edit or delete.' `
    -Include ViewListItems, AddListItems, OpenItems, ViewVersions, ViewPages, Open, UseRemoteAPIs, BrowseUserInfo

$script:FullControlName = (Get-PnPRoleDefinition | Where-Object { $_.RoleTypeKind -eq 'Administrator' } | Select-Object -First 1).Name
$owners = Get-PnPGroup -AssociatedOwnerGroup
$members = Get-PnPGroup -AssociatedMemberGroup
$visitors = Get-PnPGroup -AssociatedVisitorGroup

# Break inheritance once, without copying the site's roles (Members would keep Edit). Owners get Full Control back.
if (-not $list.HasUniqueRoleAssignments) {
    Set-PnPList -Identity $ListTitle -BreakRoleInheritance | Out-Null
    Write-Created "unique permissions on '$ListTitle' (inheritance broken, site roles not copied)"
} else {
    Write-Skipped "unique permissions on '$ListTitle'"
}
foreach ($entry in @(
        @{ Kind = 'Owners';   Group = $owners;   Role = $script:FullControlName },
        @{ Kind = 'Members';  Group = $members;  Role = $ContributorRole },
        @{ Kind = 'Visitors'; Group = $visitors; Role = $ContributorRole })) {
    if ($null -eq $entry.Group -or [string]::IsNullOrWhiteSpace($entry.Group.Title)) {
        Write-ManualFix "the site has no associated $($entry.Kind) group. Grant '$($entry.Role)' on list '$ListTitle' to the right group by hand."
        continue
    }
    Ensure-ListRole -List $ListTitle -GroupName $entry.Group.Title -Role $entry.Role
}

Write-Host ''
Write-Host "Done. Created: $($script:CreatedCount). Skipped: $($script:SkippedCount). Manual fixes needed: $($script:WarningCount)."
