#requires -Version 5.1
[CmdletBinding(SupportsShouldProcess=$true)]
param(
    [ValidateSet('Inspect', 'PrepareWorkspace', 'VerifyWorkspace', 'ImportBackup', 'PreparePower', 'RestorePower')]
    [string]$Mode = 'Inspect',
    [Parameter(Mandatory=$true)]
    [ValidatePattern('^[D-Zd-z]$')][string]$DriveLetter,
    [string]$ExpectedDiskId,
    [string[]]$Clients = @(),
    [string[]]$Projects = @(),
    [ValidateSet('Avyron','Clienti','Avyron Projects')][string]$Area,
    [string]$Account,
    [ValidateSet('Proiect','Baza de date')][string]$BackupKind,
    [string]$EncryptedSource,
    [ValidatePattern('^[0-9a-fA-F]{64}$')][string]$ExpectedSha256,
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
$workspace = Join-Path $root 'Avyron Agency'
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
if (([int]$os.BuildNumber -ne 19045 -and [int]$os.BuildNumber -lt 22000) -or
    ![Environment]::Is64BitOperatingSystem -or $os.Caption -notmatch 'Windows (10|11)') {
    throw 'Inspect this edition and build before preparing a Windows 10 22H2 or Windows 11 x64 node.'
}
if ($volume.SizeRemaining -lt 512MB) { throw 'Insufficient space on external volume.' }
function Assert-AgencyName([string]$Name) {
    if ($Name -notmatch '^[\p{L}\p{N}][\p{L}\p{M}\p{N} &()_-]{0,62}[\p{L}\p{M}\p{N})]$' -or
        $Name -match '^(CON|PRN|AUX|NUL|COM[0-9\u00B9\u00B2\u00B3]|LPT[0-9\u00B9\u00B2\u00B3])$') {
        throw 'Invalid workspace name.'
    }
}

function Get-AgencyLayout {
    $paths = [Collections.Generic.List[string]]::new()
    $paths.Add('Avyron')
    $paths.Add('Clienti')
    $paths.Add('Avyron Projects')
    $areas = @('Avyron')
    foreach ($group in @('Clienti', 'Avyron Projects')) {
        $names = if ($group -eq 'Clienti') { $Clients } else { $Projects }
        $seen = @{}
        foreach ($name in $names) {
            Assert-AgencyName $name
            $normalized = $name.Normalize()
            if ($seen.ContainsKey($normalized)) { throw 'Duplicate workspace name.' }
            $seen[$normalized] = $true
            $path = Join-Path $group $normalized
            $paths.Add($path)
            $areas += $path
        }
    }
    foreach ($area in $areas) {
        foreach ($folder in @('Documente','Facturi','Media','Media/Originale','Media/Lucru','Media/Aprobate',
            'Resurse','Agenti','AI','Skills','Proiecte','Teste Web','Teste Web/Playwright','Backup','Backup/Proiect',
            'Backup/Baza de date','Backup/Verificari','Arhiva')) {
            $paths.Add((Join-Path $area $folder))
        }
    }
    foreach ($folder in @('Sistem','Sistem/Registru','Sistem/Taskuri','Sistem/Loguri','Sistem/Temporar')) {
        $paths.Add((Join-Path 'Avyron' $folder))
    }
    return $paths
}

function Assert-AgencyDirectory([string]$Path) {
    $item = Get-Item -LiteralPath $Path -Force -ErrorAction Stop
    if (!$item.PSIsContainer -or ($item.Attributes -band [IO.FileAttributes]::ReparsePoint)) {
        throw 'Unsafe or missing workspace directory.'
    }
}

function Protect-NewAgencyRoot {
    # Never edit permissions on an existing directory or on the volume.
    if ([Environment]::OSVersion.Platform -ne 'Win32NT') { return }
    $owner = [Security.Principal.WindowsIdentity]::GetCurrent().User
    $acl = [Security.AccessControl.DirectorySecurity]::new()
    $acl.SetAccessRuleProtection($true, $false)
    $acl.SetOwner($owner)
    foreach ($sid in @($owner, [Security.Principal.SecurityIdentifier]::new('S-1-5-18'))) {
        $rule = [Security.AccessControl.FileSystemAccessRule]::new(
            $sid, 'FullControl', 'ContainerInherit,ObjectInherit', 'None', 'Allow')
        $acl.AddAccessRule($rule)
    }
    Set-Acl -LiteralPath $workspace -AclObject $acl
}

if ($Mode -in @('PrepareWorkspace','VerifyWorkspace','ImportBackup')) {
    $layout = @(Get-AgencyLayout)
    if ($Mode -eq 'PrepareWorkspace') {
        if ($existing) { throw 'Existing paths are never adopted. Use VerifyWorkspace.' }
        if (!$PSCmdlet.ShouldProcess($workspace, "Create new private workspace with $($layout.Count) folders")) { return }
        New-Item -Path $workspace -ItemType Directory -ErrorAction Stop | Out-Null
        Assert-AgencyDirectory $workspace
        Protect-NewAgencyRoot
        $rules = Join-Path $PSScriptRoot 'AGENTS.md'
        $rulesFile = Get-Item -LiteralPath $rules -Force
        if ($rulesFile.Attributes -band [IO.FileAttributes]::ReparsePoint) { throw 'Unsafe rules source.' }
        $installedRules = Join-Path (Get-Item -LiteralPath $workspace -Force).FullName 'AGENTS.md'
        [IO.File]::Copy($rulesFile.FullName,$installedRules,$false)
        foreach ($relative in $layout) {
            $path = Join-Path $workspace $relative
            Assert-AgencyDirectory (Split-Path -Parent $path)
            New-Item -Path $path -ItemType Directory -ErrorAction Stop | Out-Null
        }
    }
    Assert-AgencyDirectory $workspace
    $installedRules = Get-Item -LiteralPath (Join-Path $workspace 'AGENTS.md') -Force
    if (($installedRules.Attributes -band [IO.FileAttributes]::ReparsePoint) -or
        (Get-FileHash -LiteralPath $installedRules.FullName).Hash -ne
        (Get-FileHash -LiteralPath (Join-Path $PSScriptRoot 'AGENTS.md')).Hash) {
        throw 'Workspace rules differ. Review locally before continuing.'
    }
    foreach ($relative in $layout) { Assert-AgencyDirectory (Join-Path $workspace $relative) }
    if ([Environment]::OSVersion.Platform -eq 'Win32NT') {
        $currentAcl = Get-Acl -LiteralPath $workspace
        $currentUser = [Security.Principal.WindowsIdentity]::GetCurrent().User.Value
        $grants = $currentAcl.GetAccessRules($true,$true,[Security.Principal.SecurityIdentifier])
        if (!$currentAcl.AreAccessRulesProtected -or $grants.Count -ne 2 -or
            ($grants | Where-Object { $_.IdentityReference.Value -notin @($currentUser,'S-1-5-18') })) {
            throw 'Check private workspace permissions before use.'
        }
    }
    if ($Mode -eq 'ImportBackup') {
        if (!$Area -or !$BackupKind -or !$EncryptedSource -or !$ExpectedSha256) {
            throw 'Backup area, class, encrypted file and independent checksum required.'
        }
        $folder = Join-Path $workspace $Area
        if ($Area -eq 'Avyron') {
            if ($Account) { throw 'Unexpected subfolder for agency backup.' }
        } else {
            $allowed = if ($Area -eq 'Clienti') { $Clients } else { $Projects }
            if (!$Account -or $Account -cnotin @($allowed)) { throw 'Unknown backup scope.' }
            $folder = Join-Path $folder $Account
        }
        $destination = Join-Path (Join-Path $folder 'Backup') $BackupKind
        $source = Get-Item -LiteralPath $EncryptedSource -Force -ErrorAction Stop
        if ($source.PSProvider.Name -ne 'FileSystem' -or $source.PSIsContainer -or
            ($source.Attributes -band [IO.FileAttributes]::ReparsePoint) -or
            $source.Extension -ne '.cms' -or $source.Length -lt 1 -or
            $source.Length -gt ($volume.SizeRemaining - 512MB)) {
            throw 'Expected a regular encrypted CMS file and sufficient USB free space.'
        }
        $hash = (Get-FileHash -LiteralPath $source.FullName -Algorithm SHA256).Hash
        if ($hash -ne $ExpectedSha256) { throw 'Source checksum mismatch.' }
        # CMS ContentInfo starts with a SEQUENCE followed by the envelopedData or authEnvelopedData OID.
        # Inspect only the bounded header. The trusted sender validates encryption and recipient.
        $stream = [IO.File]::OpenRead($source.FullName)
        try {
            $header = New-Object byte[] 32
            $received = $stream.Read($header,0,$header.Length)
            $prefix = [BitConverter]::ToString($header,0,$received).Replace('-','')
            if ($prefix -notmatch '^30(?:[0-7][0-9A-F]|80|81..|82....|83......|84........)(?:06092A864886F70D010703|060B2A864886F70D0109100117)') {
                throw 'Expected CMS enveloped data.'
            }
        } finally { $stream.Dispose() }
        $destination = (Get-Item -LiteralPath $destination -Force).FullName
        $target = Join-Path $destination ($hash + '.cms')
        $receiptPath = Join-Path $destination ($hash + '.json')
        if (!$PSCmdlet.ShouldProcess($destination,'Register verified backup copy')) { return }
        if (!(Test-Path -LiteralPath $target)) {
            $pending = Join-Path $destination ([guid]::NewGuid().ToString() + '.pending')
            [IO.File]::Copy($source.FullName,$pending,$false)
            if ((Get-FileHash -LiteralPath $pending -Algorithm SHA256).Hash -ne $hash) { throw 'Incomplete copy.' }
            [IO.File]::Move($pending,$target)
        }
        $copy = Get-Item -LiteralPath $target -Force
        if (($copy.Attributes -band [IO.FileAttributes]::ReparsePoint) -or
            (Get-FileHash -LiteralPath $target -Algorithm SHA256).Hash -ne $hash) {
            throw 'Backup verification failed.'
        }
        if (!(Test-Path -LiteralPath $receiptPath)) {
            $receipt = [ordered]@{ sha256=$hash; bytes=$copy.Length; area=$Area; account=$Account
                kind=$BackupKind; checkedUtc=[DateTime]::UtcNow.ToString('o'); retention='hold'; restored=$false }
            $tempReceipt = Join-Path $destination ([guid]::NewGuid().ToString() + '.pending')
            $receiptFile = [IO.File]::Open($tempReceipt,[IO.FileMode]::CreateNew,[IO.FileAccess]::Write)
            try {
                $data = [Text.Encoding]::UTF8.GetBytes(($receipt | ConvertTo-Json))
                $receiptFile.Write($data,0,$data.Length)
            } finally { $receiptFile.Dispose() }
            [IO.File]::Move($tempReceipt,$receiptPath)
        }
        $metadata = Get-Item -LiteralPath $receiptPath -Force
        if ($metadata.Attributes -band [IO.FileAttributes]::ReparsePoint) { throw 'Unsafe receipt.' }
        $record = Get-Content -LiteralPath $receiptPath -Raw -Encoding UTF8 | ConvertFrom-Json
        if ($record.sha256 -ne $hash -or $record.bytes -ne $copy.Length -or $record.area -cne $Area -or
            [string]$record.account -cne [string]$Account -or $record.kind -cne $BackupKind) {
            throw 'Backup receipt mismatch.'
        }
        return $record
    }
    [pscustomobject]@{ Root=$workspace; Directories=$layout.Count; Clients=$Clients.Count
        Projects=$Projects.Count; Verified=$true; RemoteExecution=$false }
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
