# Isolated contract checks. All Windows management commands are local test doubles.
$ErrorActionPreference = 'Stop'
$target = Join-Path $PSScriptRoot 'OperationsNode.ps1'
$mockMachine = @{
    plan='11111111-1111-4111-8111-111111111111'; usb='USB'; reparse=$false; powerCalls=@()
}
$previousSystemDrive = $env:SystemDrive
$temp = [IO.Directory]::CreateDirectory((Join-Path ([IO.Path]::GetTempPath()) ([guid]::NewGuid().ToString())))
# Use a private name in this process only. Never shadow an actual mounted X: drive.
if (Get-PSDrive X -ErrorAction SilentlyContinue) { throw 'X: must be unused for this test.' }
New-PSDrive -Name X -PSProvider FileSystem -Root $temp.FullName | Out-Null
$env:SystemDrive = 'C:'
function Get-CimInstance($ClassName) { [pscustomobject]@{Caption='TEST'; BuildNumber='19045'; OSArchitecture='x64'} }
function Get-HotFix { [pscustomobject]@{InstalledOn=[datetime]::Today; HotFixID='TEST'} }
function Get-Volume($DriveLetter) { [pscustomobject]@{ FileSystem='NTFS'; SizeRemaining=1GB } }
function Get-Partition($DriveLetter) { [pscustomobject]@{ Number=([int]($DriveLetter -eq 'X') + 1) } }
function Get-Disk {
    param([Parameter(ValueFromPipeline)]$Partition)
    process {
        [pscustomobject]@{ Number=$Partition.Number; IsBoot=$false; IsSystem=$false; BusType=$mockMachine.usb
            IsOffline=$false; IsReadOnly=$false; UniqueId='TEST-disk'; Size=1TB }
    }
}
function Get-Item($LiteralPath,[switch]$Force,$ErrorAction) {
    if ($mockMachine.reparse -and $LiteralPath -like '*AVYRON-WORKSPACE') {
        return [pscustomobject]@{Attributes=[IO.FileAttributes]::ReparsePoint}
    }
    Microsoft.PowerShell.Management\Get-Item -LiteralPath $LiteralPath -Force:$Force -ErrorAction $(if($ErrorAction){$ErrorAction}else{'Stop'})
}
function powercfg.exe {
    $global:LASTEXITCODE = 0
    $mockMachine.powerCalls += ($args -join ' ')
    if ($args[0] -eq '/getactivescheme') { return "TEST $($mockMachine.plan)" }
}
function Check($condition, $msg) { if (!$condition) { throw $msg } }
function ShouldReject([scriptblock]$action, $expected) {
    try { & $action } catch { if ($_.Exception.Message -like "*$expected*") { return }; throw }
    throw "Accepted an invalid operation: $expected"
}

try {
    $config = @{ DriveLetter='X'; ExpectedDiskId='TEST-disk' }
    $inspection = & $target @config
    Check ($inspection.DiskId -eq 'TEST-disk' -and !$inspection.WorkspaceExists) 'Inspect did not identify an empty test volume.'
    & $target @config -Mode PrepareWorkspace -WhatIf
    Check (!(Test-Path 'X:\AVYRON-WORKSPACE')) 'WhatIf wrote a folder.'
    ShouldReject { & $target -DriveLetter X -Mode PrepareWorkspace -ExpectedDiskId 'TEST-wrong' } 'identity mismatch'
    $mockMachine.usb = 'SATA'
    ShouldReject { & $target @config } 'external USB'
    $mockMachine.usb = 'USB'
    $mockMachine.reparse = $true
    ShouldReject { & $target @config -Mode PrepareWorkspace } 'reparse point'
    $mockMachine.reparse = $false
    & $target @config -Mode PrepareWorkspace
    Check (Test-Path 'X:\AVYRON-WORKSPACE' -PathType Container) 'Expected one new empty workspace.'
    ShouldReject { & $target @config -Mode PrepareWorkspace } 'Existing paths'
    & $target @config -Mode PreparePower -WhatIf
    Check (!($mockMachine.powerCalls -like '/duplicatescheme *')) 'WhatIf modified power policy.'
    & $target @config -Mode PreparePower | Out-Null
    Check (@($mockMachine.powerCalls -like '/setacvalueindex *').Count -eq 3) 'Expected three AC-only timer changes.'
    Check (!($mockMachine.powerCalls -like '/setdcvalueindex *')) 'Battery policy changed.'
    & $target -DriveLetter X -Mode RestorePower -OriginalPowerScheme $mockMachine.plan
    Check ($mockMachine.powerCalls[-1] -eq "/setactive $($mockMachine.plan)") 'Rollback did not restore the specified plan.'
    Write-Output 'Windows package contract checks passed with a disposable volume and mocked OS.'
} finally {
    $env:SystemDrive = $previousSystemDrive
    Remove-PSDrive X
    # Only the unique disposable fixture owned by this test is removed.
    $temp.Delete($true)
}
