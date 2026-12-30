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
function Get-CimInstance($ClassName) { [pscustomobject]@{Caption='Microsoft Windows 10 Pro'; BuildNumber='19045'; OSArchitecture='x64'} }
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
    if ($mockMachine.reparse -and $LiteralPath -like '*Avyron Agency') {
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
    Check (!(Test-Path 'X:\Avyron Agency')) 'WhatIf wrote a folder.'
    ShouldReject { & $target -DriveLetter X -Mode PrepareWorkspace -ExpectedDiskId 'TEST-wrong' } 'identity mismatch'
    $mockMachine.usb = 'SATA'
    ShouldReject { & $target @config } 'external USB'
    $mockMachine.usb = 'USB'
    $mockMachine.reparse = $true
    ShouldReject { & $target @config -Mode PrepareWorkspace } 'reparse point'
    $mockMachine.reparse = $false
    foreach ($unsafe in @('../test','A\B','NUL','X:stream','CON','ABC.','test ')) {
        ShouldReject { & $target @config -Clients @($unsafe) -Mode PrepareWorkspace } 'Invalid workspace name'
    }
    ShouldReject { & $target @config -Projects @('Demo','demo') -Mode PrepareWorkspace } 'Duplicate workspace name'
    $layout = @{Clients=@('TEST Agency','TEST HR');Projects=@('TEST Project','TEST Store')}
    $result = & $target @config @layout -Mode PrepareWorkspace
    Check ($result.Verified -and $result.Directories -eq 102) 'Incomplete workspace structure.'
    Check (Test-Path 'X:\Avyron Agency\Avyron\Backup\Baza de date') 'Missing DB archive.'
    Check (Test-Path 'X:\Avyron Agency\Clienti\TEST HR\Facturi') 'Missing client invoices.'
    Check (Test-Path 'X:\Avyron Agency\Avyron Projects\TEST Store\Teste Web\Playwright') 'Missing project QA.'
    $verified = & $target @config @layout -Mode VerifyWorkspace
    Check ($verified.Verified -and $verified.Directories -eq $result.Directories) 'Read-only verification failed.'
    Check (Test-Path 'X:\Avyron Agency' -PathType Container) 'Expected the new workspace.'
    ShouldReject { & $target @config -Mode PrepareWorkspace } 'Existing paths'
    $sample = Join-Path $temp.FullName 'TEST.cms'
    [IO.File]::WriteAllText($sample,'TEST fixture for copy integrity only')
    $transfer = @{ Mode='ImportBackup'; Area='Clienti'; Account='TEST HR'; BackupKind='Proiect'
        EncryptedSource=$sample; ExpectedSha256=('0'*64) }
    ShouldReject { & $target @config @layout @transfer } 'Source checksum mismatch'
    $transfer.ExpectedSha256 = (Get-FileHash -LiteralPath $sample).Hash
    ShouldReject { & $target @config @layout @transfer } 'Expected CMS enveloped data'
    $key = [Security.Cryptography.RSA]::Create(2048)
    $request = [Security.Cryptography.X509Certificates.CertificateRequest]::new(
        'CN=TEST', $key, [Security.Cryptography.HashAlgorithmName]::SHA256, [Security.Cryptography.RSASignaturePadding]::Pkcs1)
    $certificate = $request.CreateSelfSigned([DateTimeOffset]::UtcNow.AddMinutes(-1),[DateTimeOffset]::UtcNow.AddHours(1))
    $content = [Security.Cryptography.Pkcs.ContentInfo]::new([Text.Encoding]::UTF8.GetBytes('TEST-only'))
    $envelope = [Security.Cryptography.Pkcs.EnvelopedCms]::new($content)
    $envelope.Encrypt([Security.Cryptography.Pkcs.CmsRecipient]::new($certificate))
    [IO.File]::WriteAllBytes($sample,$envelope.Encode())
    $transfer.ExpectedSha256 = (Get-FileHash -LiteralPath $sample).Hash
    $first = & $target @config @layout @transfer
    $again = & $target @config @layout @transfer
    Check ($first.checkedUtc -eq $again.checkedUtc -and !$again.restored) 'Backup was duplicated or claimed restored.'
    $copy = Get-ChildItem 'X:\Avyron Agency\Clienti\TEST HR\Backup\Proiect' -Filter '*.cms'
    $restore = [Security.Cryptography.Pkcs.EnvelopedCms]::new()
    $restore.Decode([IO.File]::ReadAllBytes($copy.FullName))
    $restore.Decrypt([Security.Cryptography.X509Certificates.X509Certificate2Collection]::new($certificate))
    Check ([Text.Encoding]::UTF8.GetString($restore.ContentInfo.Content) -eq 'TEST-only') 'Restore failed.'
    $certificate.Dispose()
    $key.Dispose()
    $transfer.Account='Unregistered'
    ShouldReject { & $target @config @layout @transfer } 'Unknown backup scope'
    Check (@(Get-ChildItem 'X:\Avyron Agency\Clienti\TEST HR\Backup\Proiect').Count -eq 2) 'Expected one backup and receipt.'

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
