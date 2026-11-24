#Requires -Version 7.4
#Requires -Modules PnP.PowerShell
<#
.SYNOPSIS
    TEMPLATE provisioning script. Copy this folder to provisioning/<feature>/, rename the example
    in the "Definitions" section, and edit only that section.

.DESCRIPTION
    Creates SharePoint lists, columns, indexes, groups, permissions and Config items with PnP PowerShell.
    Rules (CLAUDE.md, "Provisioning"):
      - Idempotent: every helper checks first and creates only what is missing. A second run changes nothing.
      - Additive only: nothing is renamed, deleted or retyped. If an existing column has a different type,
        the script stops with an error. Write a migration note instead.
      - No tenant, site URL, client ID, user or secret is hardcoded.
      - Internal names come from docs/business-cycles/<cycle>.md.
    Claude Code writes these scripts but never runs them. The human runs them on Dev, then Test, then Prod.

.PARAMETER SiteUrl
    Full URL of the target site, for example https://<tenant>.sharepoint.com/sites/<site>.

.PARAMETER ClientId
    Client ID of the Entra ID app registration used for interactive sign-in.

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
    [string] $ClientId
)

$ErrorActionPreference = 'Stop'

# ===========================================================================
# Helpers. Do not edit. Each one checks first, creates only if missing,
# and prints "created" or "skipped".
# ===========================================================================

$script:CreatedCount = 0
$script:SkippedCount = 0

function Write-Created([string] $What) {
    $script:CreatedCount++
    Write-Host "  created: $What" -ForegroundColor Green
}

function Write-Skipped([string] $What) {
    $script:SkippedCount++
    Write-Host "  skipped: $What (already exists)" -ForegroundColor DarkGray
}

function Ensure-List {
    param(
        [Parameter(Mandatory = $true)] [string] $Title,
        [ValidateSet('GenericList', 'DocumentLibrary')] [string] $Template = 'GenericList',
        [switch] $EnableVersioning
    )
    $list = Get-PnPList -Identity $Title
    if ($null -eq $list) {
        New-PnPList -Title $Title -Template $Template -EnableVersioning:$EnableVersioning | Out-Null
        Write-Created "list '$Title' ($Template)"
        return
    }
    Write-Skipped "list '$Title'"
    # Turning versioning on is additive. The script never turns it off.
    if ($EnableVersioning -and -not $list.EnableVersioning) {
        Set-PnPList -Identity $Title -EnableVersioning $true | Out-Null
        Write-Created "versioning on list '$Title'"
    }
}

function Ensure-Field {
    param(
        [Parameter(Mandatory = $true)] [string] $List,
        [Parameter(Mandatory = $true)] [string] $InternalName,
        [Parameter(Mandatory = $true)] [string] $DisplayName,
        [Parameter(Mandatory = $true)]
        [ValidateSet('Choice', 'Text', 'Note', 'Number', 'Currency', 'DateTime', 'User', 'Lookup')]
        [string] $Type,
        [string[]] $Choices,
        [switch] $Required,
        # Lookup only: title of the list to look up, and the column to show (default Title).
        [string] $LookupList,
        [string] $LookupField = 'Title'
    )

    $existing = Get-PnPField -List $List -Identity $InternalName -ErrorAction SilentlyContinue
    if ($null -ne $existing) {
        if ($existing.TypeAsString -ne $Type) {
            throw "Column '$List/$InternalName' exists as '$($existing.TypeAsString)' but the spec says '$Type'. This script never retypes a column. Write a migration note instead."
        }
        Write-Skipped "column '$List/$InternalName' ($Type)"
        return
    }

    if ($Type -eq 'Choice' -and (-not $Choices -or $Choices.Count -eq 0)) {
        throw "Column '$List/$InternalName' is a Choice column but no -Choices were given."
    }

    if ($Type -eq 'Lookup') {
        if ([string]::IsNullOrWhiteSpace($LookupList)) {
            throw "Column '$List/$InternalName' is a Lookup column but no -LookupList was given."
        }
        $target = Get-PnPList -Identity $LookupList
        if ($null -eq $target) {
            throw "Lookup target list '$LookupList' for '$List/$InternalName' not found. Create it earlier in this script."
        }
        # Add-PnPField has no lookup parameters, so lookups are added from field XML.
        $esc = { param($s) [System.Security.SecurityElement]::Escape($s) }
        $fieldXml = '<Field Type="Lookup" ID="{{{0}}}" Name="{1}" StaticName="{1}" DisplayName="{2}" List="{{{3}}}" ShowField="{4}" Required="{5}" />' -f `
            ([guid]::NewGuid()), (& $esc $InternalName), (& $esc $DisplayName), $target.Id, (& $esc $LookupField), ($(if ($Required) { 'TRUE' } else { 'FALSE' }))
        Add-PnPFieldFromXml -List $List -FieldXml $fieldXml | Out-Null
        Write-Created "column '$List/$InternalName' (Lookup to '$LookupList'.$LookupField)"
        return
    }

    $params = @{
        List             = $List
        InternalName     = $InternalName
        DisplayName      = $DisplayName
        Type             = $Type
        Required         = [bool] $Required
        AddToDefaultView = $true
    }
    if ($Type -eq 'Choice') { $params.Choices = $Choices }
    Add-PnPField @params | Out-Null
    Write-Created "column '$List/$InternalName' ($Type)"
}

function Ensure-Index {
    param(
        [Parameter(Mandatory = $true)] [string] $List,
        [Parameter(Mandatory = $true)] [string] $InternalName
    )
    $field = Get-PnPField -List $List -Identity $InternalName -ErrorAction SilentlyContinue
    if ($null -eq $field) {
        throw "Cannot index '$List/$InternalName': the column does not exist. Call Ensure-Field first."
    }
    if ($field.Indexed) {
        Write-Skipped "index on '$List/$InternalName'"
        return
    }
    Set-PnPField -List $List -Identity $InternalName -Values @{ Indexed = $true } | Out-Null
    Write-Created "index on '$List/$InternalName'"
}

function Ensure-Group-Permission {
    param(
        [Parameter(Mandatory = $true)] [string] $GroupName,
        [string] $Description = '',
        # Permission level name, for example 'Read', 'Contribute', 'Edit'. Names are localized on non-English sites.
        [Parameter(Mandatory = $true)] [string] $Role,
        # Optional: grant the role on this list only. Leave empty to grant it on the site.
        [string] $List
    )

    $group = Get-PnPGroup -Identity $GroupName -ErrorAction SilentlyContinue
    if ($null -eq $group) {
        New-PnPGroup -Title $GroupName -Description $Description | Out-Null
        Write-Created "group '$GroupName'"
    } else {
        Write-Skipped "group '$GroupName'"
    }

    if ([string]::IsNullOrWhiteSpace($List)) {
        $current = @(Get-PnPGroupPermissions -Identity $GroupName -ErrorAction SilentlyContinue | ForEach-Object { $_.Name })
        if ($current -contains $Role) {
            Write-Skipped "role '$Role' for '$GroupName' on the site"
            return
        }
        Set-PnPGroupPermissions -Identity $GroupName -AddRole $Role | Out-Null
        Write-Created "role '$Role' for '$GroupName' on the site"
        return
    }

    # List scope: read the list's role assignments for this group.
    $listObj = Get-PnPList -Identity $List
    if ($null -eq $listObj) {
        throw "Cannot grant '$Role' on '$List': the list does not exist. Call Ensure-List first."
    }
    $assignments = Get-PnPProperty -ClientObject $listObj -Property RoleAssignments
    $hasRole = $false
    foreach ($assignment in $assignments) {
        $member = Get-PnPProperty -ClientObject $assignment -Property Member
        if ($member.Title -ne $GroupName) { continue }
        $bindings = Get-PnPProperty -ClientObject $assignment -Property RoleDefinitionBindings
        if (@($bindings | ForEach-Object { $_.Name }) -contains $Role) { $hasRole = $true }
    }
    if ($hasRole) {
        Write-Skipped "role '$Role' for '$GroupName' on list '$List'"
        return
    }
    # Note: granting a role on a list gives the list its own permissions (breaks inheritance from the site).
    Set-PnPGroupPermissions -Identity $GroupName -List $List -AddRole $Role | Out-Null
    Write-Created "role '$Role' for '$GroupName' on list '$List'"
}

function Ensure-ConfigItem {
    param(
        [Parameter(Mandatory = $true)] [string] $ConfigList,
        # Unique key of the setting, stored in Title.
        [Parameter(Mandatory = $true)] [string] $Title,
        # Other column values by internal name, for example @{ Value = 'ExampleRequests' }.
        [hashtable] $Values = @{}
    )
    $escaped = [System.Security.SecurityElement]::Escape($Title)
    $caml = "<View><Query><Where><Eq><FieldRef Name='Title'/><Value Type='Text'>$escaped</Value></Eq></Where></Query><ViewFields><FieldRef Name='Title'/></ViewFields><RowLimit>1</RowLimit></View>"
    $found = @(Get-PnPListItem -List $ConfigList -Query $caml)
    if ($found.Count -gt 0) {
        # Existing values are never overwritten.
        Write-Skipped "Config item '$Title'"
        return
    }
    $itemValues = @{ Title = $Title }
    foreach ($key in $Values.Keys) { $itemValues[$key] = $Values[$key] }
    Add-PnPListItem -List $ConfigList -Values $itemValues | Out-Null
    Write-Created "Config item '$Title'"
}

# ===========================================================================
# Connect
# ===========================================================================

Write-Host "Connecting to $SiteUrl ..."
Connect-PnPOnline -Url $SiteUrl -Interactive -ClientId $ClientId

# ===========================================================================
# Definitions. Edit this section only. Names must match docs/business-cycles/<cycle>.md.
# ===========================================================================

# --- EXAMPLE: copy and rename. "ExampleRequests" is not a real list. ---------
Write-Host 'List: ExampleRequests (EXAMPLE)'
Ensure-List  -Title 'ExampleRequests' -Template GenericList -EnableVersioning
Ensure-Field -List 'ExampleRequests' -InternalName 'Status' -DisplayName 'Status' -Type Choice `
             -Choices 'Draft', 'Submitted', 'Approved', 'Rejected' -Required
Ensure-Field -List 'ExampleRequests' -InternalName 'Amount' -DisplayName 'Amount' -Type Currency
Ensure-Index -List 'ExampleRequests' -InternalName 'Status'
# --- END EXAMPLE --------------------------------------------------------------

# More patterns (uncomment and adapt):
# Ensure-Field -List 'ExampleRequests' -InternalName 'Notes'       -DisplayName 'Notes'        -Type Note
# Ensure-Field -List 'ExampleRequests' -InternalName 'NeededBy'    -DisplayName 'Needed by'    -Type DateTime
# Ensure-Field -List 'ExampleRequests' -InternalName 'Approver'    -DisplayName 'Approver'     -Type User
# Ensure-Field -List 'ExampleRequests' -InternalName 'Department'  -DisplayName 'Department'   -Type Lookup -LookupList 'Departments'
# Ensure-Group-Permission -GroupName 'Example Approvers' -Description 'Approves example requests' -Role 'Contribute' -List 'ExampleRequests'
# Ensure-ConfigItem -ConfigList 'Config' -Title 'ExampleRequestsListTitle' -Values @{ Value = 'ExampleRequests' }

Write-Host ''
Write-Host "Done. Created: $($script:CreatedCount). Skipped: $($script:SkippedCount)."
