<#
.SYNOPSIS
    TEMPLATE provisioning script. Copy this folder to provisioning/<feature>/ and edit the
    "Definitions" section only.

.DESCRIPTION
    Creates SharePoint lists, columns, indexes, permission groups and Config items with PnP PowerShell.
    Rules (see CLAUDE.md, "Provisioning"):
      - Idempotent: everything is checked before it is created. Running the script twice changes nothing.
      - Additive only: it never renames, deletes or changes the type of an existing list or column.
        If an existing column has a different type, the script reports it and stops. Write a migration note instead.
      - No tenant, site URL, client ID, user or secret is hardcoded.
      - Internal names come from docs/business-cycles/<cycle>.md.

.PARAMETER SiteUrl
    Full URL of the target site. Run on Dev first, then Test, then Prod.

.PARAMETER ClientId
    Client ID of the Entra ID app registration used by PnP PowerShell for interactive sign-in.

.EXAMPLE
    ./provision.ps1 -SiteUrl "https://<tenant>.sharepoint.com/sites/<site>" -ClientId "<app-client-id>"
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

# ---------------------------------------------------------------------------
# Definitions: edit this section only. Values must match docs/business-cycles/<cycle>.md.
# ---------------------------------------------------------------------------

# Title of the Config list that holds app settings.
$ConfigListTitle = 'Config'

$Lists = @(
    @{
        Title       = 'ExampleList'          # list title (also read from the Config list by the app)
        Template    = 'GenericList'          # GenericList or DocumentLibrary
        Versioning  = $true                  # turn on when the spec needs history
        Fields      = @(
            @{ InternalName = 'ExampleStatus'; DisplayName = 'Status'; Type = 'Choice'; Choices = @('Draft', 'Submitted'); Required = $true; Indexed = $true }
            @{ InternalName = 'ExampleAmount'; DisplayName = 'Amount'; Type = 'Number'; Required = $false; Indexed = $false }
            @{ InternalName = 'ExampleOwner';  DisplayName = 'Owner';  Type = 'User';   Required = $false; Indexed = $true }
        )
    }
)

# SharePoint groups the spec asks for. Leave empty if none.
$Groups = @(
    # @{ Name = 'Example Approvers'; Description = 'Can approve example requests' }
)

# Starter items for the Config list, keyed by Title. Added only when missing; existing values are never overwritten.
$ConfigItems = @(
    # @{ Title = 'ExampleListTitle'; Value = 'ExampleList' }
)

# ---------------------------------------------------------------------------
# Helpers: do not edit below this line.
# ---------------------------------------------------------------------------

$script:Created = New-Object System.Collections.Generic.List[string]
$script:Skipped = New-Object System.Collections.Generic.List[string]

function Write-Created([string] $What) { $script:Created.Add($What); Write-Host "  [created] $What" -ForegroundColor Green }
function Write-Skipped([string] $What) { $script:Skipped.Add($What); Write-Host "  [skipped] $What (already exists)" -ForegroundColor DarkGray }

function Confirm-List([hashtable] $Def) {
    $list = Get-PnPList -Identity $Def.Title -ErrorAction SilentlyContinue
    if ($null -eq $list) {
        if ($Def.Versioning) {
            New-PnPList -Title $Def.Title -Template $Def.Template -EnableVersioning | Out-Null
        } else {
            New-PnPList -Title $Def.Title -Template $Def.Template | Out-Null
        }
        Write-Created "list '$($Def.Title)'"
    } else {
        Write-Skipped "list '$($Def.Title)'"
        if ($Def.Versioning -and -not $list.EnableVersioning) {
            Set-PnPList -Identity $Def.Title -EnableVersioning $true | Out-Null
            Write-Created "versioning on '$($Def.Title)'"
        }
    }
}

function Confirm-Field([string] $ListTitle, [hashtable] $Def) {
    $field = Get-PnPField -List $ListTitle -Identity $Def.InternalName -ErrorAction SilentlyContinue
    if ($null -eq $field) {
        $params = @{
            List         = $ListTitle
            InternalName = $Def.InternalName
            DisplayName  = $Def.DisplayName
            Type         = $Def.Type
            Required     = [bool] $Def.Required
            AddToDefaultView = $true
        }
        if ($Def.Type -eq 'Choice' -and $Def.Choices) { $params.Choices = $Def.Choices }
        Add-PnPField @params | Out-Null
        Write-Created "column '$ListTitle/$($Def.InternalName)' ($($Def.Type))"
    } else {
        if ($field.TypeAsString -ne $Def.Type) {
            throw "Column '$ListTitle/$($Def.InternalName)' exists as '$($field.TypeAsString)', spec says '$($Def.Type)'. This script never changes column types. Write a migration note instead."
        }
        Write-Skipped "column '$ListTitle/$($Def.InternalName)'"
    }

    if ($Def.Indexed) {
        $field = Get-PnPField -List $ListTitle -Identity $Def.InternalName
        if (-not $field.Indexed) {
            Set-PnPField -List $ListTitle -Identity $Def.InternalName -Values @{ Indexed = $true } | Out-Null
            Write-Created "index on '$ListTitle/$($Def.InternalName)'"
        } else {
            Write-Skipped "index on '$ListTitle/$($Def.InternalName)'"
        }
    }
}

function Confirm-Group([hashtable] $Def) {
    $group = Get-PnPGroup -Identity $Def.Name -ErrorAction SilentlyContinue
    if ($null -eq $group) {
        New-PnPSiteGroup -Name $Def.Name -Description $Def.Description | Out-Null
        Write-Created "group '$($Def.Name)'"
    } else {
        Write-Skipped "group '$($Def.Name)'"
    }
}

function Confirm-ConfigItem([hashtable] $Def) {
    $title = $Def.Title.Replace("'", "''")
    $existing = Get-PnPListItem -List $ConfigListTitle -PageSize 1 -Query "<View><Query><Where><Eq><FieldRef Name='Title'/><Value Type='Text'>$title</Value></Eq></Where></Query><RowLimit>1</RowLimit></View>"
    if ($null -eq $existing -or @($existing).Count -eq 0) {
        Add-PnPListItem -List $ConfigListTitle -Values $Def | Out-Null
        Write-Created "Config item '$($Def.Title)'"
    } else {
        Write-Skipped "Config item '$($Def.Title)'"
    }
}

# ---------------------------------------------------------------------------
# Run
# ---------------------------------------------------------------------------

Write-Host "Connecting to $SiteUrl ..."
Connect-PnPOnline -Url $SiteUrl -Interactive -ClientId $ClientId

foreach ($listDef in $Lists) {
    Write-Host "List: $($listDef.Title)"
    Confirm-List $listDef
    foreach ($fieldDef in $listDef.Fields) {
        Confirm-Field $listDef.Title $fieldDef
    }
}

if ($Groups.Count -gt 0) {
    Write-Host 'Groups'
    foreach ($groupDef in $Groups) { Confirm-Group $groupDef }
}

if ($ConfigItems.Count -gt 0) {
    Write-Host "Config list: $ConfigListTitle"
    if ($null -eq (Get-PnPList -Identity $ConfigListTitle -ErrorAction SilentlyContinue)) {
        throw "Config list '$ConfigListTitle' not found. Provision it first."
    }
    foreach ($itemDef in $ConfigItems) { Confirm-ConfigItem $itemDef }
}

Write-Host ''
Write-Host "Done. Created: $($script:Created.Count). Skipped: $($script:Skipped.Count)."
