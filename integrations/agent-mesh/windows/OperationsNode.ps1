#requires -Version 5.1
[CmdletBinding(SupportsShouldProcess=$true)]
param(
    [ValidateSet('Inspect', 'PrepareWorkspace', 'PreparePower', 'RestorePower')]
    [string]$Mode = 'Inspect',
    [Parameter(Mandatory=$true)]
    [ValidatePattern('^[D-Zd-z]$')][string]$DriveLetter,
    [string]$ExpectedDiskId,
    [guid]$OriginalPowerScheme
)
Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

function Invoke-PowerCfg([string[]]$Arguments) {
    $result = & powercfg.exe @Arguments
    if ($LASTEXITCODE -ne 0) { throw 'powercfg failed. Inspect the active plan before continuing.' }
    return $result
}

# Restoring the previous AC policy must also work if the USB disk is offline.
if ($Mode -eq 'RestorePower') {
    if (!$OriginalPowerScheme -or $OriginalPowerScheme -eq [guid]::Empty) { throw 'Original scheme GUID required.' }
    if ($PSCmdlet.ShouldProcess('Power policy', 'Reactivate the recorded original scheme')) {
        Invoke-PowerCfg @('/setactive', $OriginalPowerScheme.ToString())
    }
    return
}

$os = Get-CimInstance Win32_OperatingSystem
$volume = Get-Volume -DriveLetter $DriveLetter
$partition = Get-Partition -DriveLetter $DriveLetter
$disk = $partition | Get-Disk
$systemDisk = Get-Partition -DriveLetter ($env:SystemDrive.TrimEnd(':')) | Get-Disk
$root = '{0}:\' -f $DriveLetter.ToUpperInvariant()
$workspace = Join-Path $root 'AVYRON-WORKSPACE'
if ($disk.Number -eq $systemDisk.Number -or $disk.IsBoot -or $disk.IsSystem -or
    $disk.BusType -ne 'USB' -or $disk.IsOffline -or $disk.IsReadOnly -or
    $volume.FileSystem -ne 'NTFS' -or !$disk.UniqueId) {
    throw 'Select an online, writable, external USB NTFS disk distinct from the system disk.'
}
if ((Get-Item -LiteralPath $root -Force).Attributes -band [IO.FileAttributes]::ReparsePoint) {
    throw 'The volume root is a reparse point.'
}
$existing = Get-Item -LiteralPath $workspace -Force -ErrorAction SilentlyContinue
if ($existing -and ($existing.Attributes -band [IO.FileAttributes]::ReparsePoint)) {
    throw 'The proposed workspace is a reparse point.'
}
$activePlan = (Invoke-PowerCfg @('/getactivescheme')) -join ' '
$match = [regex]::Match($activePlan, '(?i)[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}')
if (!$match.Success) { throw 'Could not identify the original power plan.' }
$original = $match.Value
if ($Mode -eq 'Inspect') {
    [pscustomobject]@{
        OperatingSystem=$os.Caption; Build=$os.BuildNumber; Architecture=$os.OSArchitecture
        LastHotfix=(Get-HotFix | Sort-Object InstalledOn -Descending | Select-Object -First 1 -ExpandProperty HotFixID)
        DiskId=$disk.UniqueId; Bus=$disk.BusType; CapacityBytes=$disk.Size; FreeBytes=$volume.SizeRemaining
        WorkspaceExists=[bool]$existing; OriginalPowerScheme=$original
        EsuVerification='Manual verification of edition, ESU entitlement, coverage and current cumulative update required'
    }
    return
}
if (!$ExpectedDiskId -or $disk.UniqueId -cne $ExpectedDiskId) { throw 'Disk identity mismatch.' }
if ($os.BuildNumber -ne '19045' -or [Environment]::Is64BitOperatingSystem -ne $true) {
    throw 'Windows 10 22H2 x64 required for this package.'
}
if ($volume.SizeRemaining -lt 512MB) { throw 'Insufficient space on external volume.' }
if ($Mode -eq 'PrepareWorkspace') {
    if ($existing) { throw 'Choose a new workspace in a separately reviewed configuration. Existing paths are never adopted.' }
    if ($PSCmdlet.ShouldProcess($workspace, 'Create one new empty workspace')) {
        # No -Force, recursive enumeration, cleanup or writes to child paths.
        New-Item -Path $workspace -ItemType Directory -ErrorAction Stop | Out-Null
    }
    return
}
if ($PSCmdlet.ShouldProcess('Power policy', 'Clone current plan and change AC display and standby timers')) {
    $clone = [guid]::NewGuid().ToString()
    Write-Output ("Original plan: {0}. Restore with powercfg.exe /setactive {0}" -f $original)
    Write-Output ("New plan: {0}" -f $clone)
    Invoke-PowerCfg @('/duplicatescheme', $original, $clone)
    # Timeouts are seconds here. Battery and lid settings stay in the cloned plan.
    Invoke-PowerCfg @('/setacvalueindex', $clone, 'SUB_VIDEO', 'VIDEOIDLE', '300')
    Invoke-PowerCfg @('/setacvalueindex', $clone, 'SUB_SLEEP', 'STANDBYIDLE', '0')
    Invoke-PowerCfg @('/setacvalueindex', $clone, 'SUB_SLEEP', 'HIBERNATEIDLE', '0')
    Invoke-PowerCfg @('/setactive', $clone)
    Invoke-PowerCfg @('/getactivescheme')
}
