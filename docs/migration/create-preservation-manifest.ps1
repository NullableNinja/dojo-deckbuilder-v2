param([string]$RepositoryRoot = (Split-Path -Parent (Split-Path -Parent $PSScriptRoot)))
$ErrorActionPreference = 'Stop'
$RepositoryRoot = (Resolve-Path -LiteralPath $RepositoryRoot).Path
$localBackup = 'backup-v2-before-migration'
$remoteBackup = 'origin/backup-v2-before-migration'
$backupHash = (& git -C $RepositoryRoot rev-parse $localBackup).Trim()
$remoteBackupHash = (& git -C $RepositoryRoot rev-parse $remoteBackup).Trim()
if ($backupHash -ne $remoteBackupHash) { throw "Backup refs differ: $backupHash versus $remoteBackupHash" }
$prefixes = @('app/assets/fighters/', 'redesign/', 'playground/', 'engine/', 'docs/', 'review/', 'content/', 'app/data/')
$tracked = @(& git -C $RepositoryRoot ls-files)
$trackedSet = [Collections.Generic.HashSet[string]]::new([StringComparer]::OrdinalIgnoreCase)
foreach ($path in $tracked) { [void]$trackedSet.Add($path.Replace('\','/')) }
$ignoredLines = @(& git -C $RepositoryRoot ls-files --others --ignored --exclude-standard)
$ignored = @($ignoredLines | Where-Object { $_ -match '^(playground|redesign|review)/' })
$ignoredSet = [Collections.Generic.HashSet[string]]::new([StringComparer]::OrdinalIgnoreCase)
foreach ($path in $ignored) { [void]$ignoredSet.Add($path.Replace('\','/')) }
$records = [Collections.Generic.List[object]]::new()
$all = Get-ChildItem -LiteralPath $RepositoryRoot -Recurse -File -Force | Where-Object {
    $relative = $_.FullName.Substring($RepositoryRoot.Length + 1).Replace('\','/')
    ($prefixes | Where-Object { $relative.StartsWith($_, [StringComparison]::OrdinalIgnoreCase) }).Count -gt 0 -and
    $relative -notmatch '(^|/)(node_modules|dist)/'
}
foreach ($file in $all) {
    $relative = $file.FullName.Substring($RepositoryRoot.Length + 1).Replace('\','/')
    $isTracked = $trackedSet.Contains($relative)
    $isIgnored = $ignoredSet.Contains($relative)
    $width = $null; $height = $null
    if ($file.Extension -in @('.png','.webp')) {
        $bytes = [IO.File]::ReadAllBytes($file.FullName)
        if ($file.Extension -eq '.png' -and $bytes.Length -ge 24 -and [Text.Encoding]::ASCII.GetString($bytes,1,3) -eq 'PNG') {
            $width = ([uint32]$bytes[16] * 16777216) + ([uint32]$bytes[17] * 65536) + ([uint32]$bytes[18] * 256) + [uint32]$bytes[19]
            $height = ([uint32]$bytes[20] * 16777216) + ([uint32]$bytes[21] * 65536) + ([uint32]$bytes[22] * 256) + [uint32]$bytes[23]
        } elseif ($file.Extension -eq '.webp' -and $bytes.Length -ge 30 -and [Text.Encoding]::ASCII.GetString($bytes,8,4) -eq 'WEBP') {
            $chunk = [Text.Encoding]::ASCII.GetString($bytes,12,4)
            if ($chunk -eq 'VP8X') {
                $width = 1 + [int]$bytes[24] + (256 * [int]$bytes[25]) + (65536 * [int]$bytes[26])
                $height = 1 + [int]$bytes[27] + (256 * [int]$bytes[28]) + (65536 * [int]$bytes[29])
            } elseif ($chunk -eq 'VP8L' -and $bytes[20] -eq 47) {
                $width = 1 + (([int]$bytes[22] -band 63) * 256) + [int]$bytes[21]
                $height = 1 + (([int]$bytes[24] -band 15) * 1024) + ([int]$bytes[23] * 4) + (([int]$bytes[22] -band 192) -shr 6)
            } elseif ($chunk -eq 'VP8 ' -and $bytes.Length -ge 30) {
                $width = (([int]$bytes[27] -band 63) * 256) + [int]$bytes[26]
                $height = (([int]$bytes[29] -band 63) * 256) + [int]$bytes[28]
            }
        }
    }
    $records.Add([pscustomobject]@{
        path = $relative
        bytes = $file.Length
        sha256 = (Get-FileHash -LiteralPath $file.FullName -Algorithm SHA256).Hash.ToLowerInvariant()
        dimensions = if ($null -ne $width -and $null -ne $height) { [pscustomobject]@{width=$width;height=$height} } else { $null }
        tracked = $isTracked
        ignored = $isIgnored
        presentInLocalBackup = $isTracked
        presentInRemoteBackup = $isTracked
    })
}
$manifest = [pscustomobject]@{
    generatedAt = (Get-Date).ToString('yyyy-MM-ddTHH:mm:ssK')
    sourceBranch = (& git -C $RepositoryRoot branch --show-current).Trim()
    sourceCommit = (& git -C $RepositoryRoot rev-parse HEAD).Trim()
    localBackupBranch = $localBackup
    localBackupCommit = $backupHash
    remoteBackupBranch = $remoteBackup
    remoteBackupCommit = $remoteBackupHash
    recordCount = $records.Count
    trackedRecordCount = @($records | Where-Object tracked).Count
    ignoredLocalOnlyRecordCount = @($records | Where-Object ignored).Count
    files = @($records | Sort-Object path)
}
$out = Join-Path $RepositoryRoot 'docs/migration/ASSET-PRESERVATION-MANIFEST.json'
$manifest | ConvertTo-Json -Depth 5 | Set-Content -LiteralPath $out -Encoding utf8
Write-Output "Wrote $($manifest.recordCount) records ($($manifest.trackedRecordCount) tracked, $($manifest.ignoredLocalOnlyRecordCount) ignored local-only) to $out"
