param([string]$RepositoryRoot = (Split-Path -Parent (Split-Path -Parent $PSScriptRoot)))
$ErrorActionPreference = 'Stop'
$RepositoryRoot = (Resolve-Path -LiteralPath $RepositoryRoot).Path
$baselinePath = Join-Path $RepositoryRoot 'docs/migration/ASSET-PRESERVATION-MANIFEST.json'
$baseline = Get-Content -LiteralPath $baselinePath -Raw | ConvertFrom-Json
$baselineByPath = @{}
foreach ($record in $baseline.files) { $baselineByPath[$record.path] = $record }
$records = [Collections.Generic.List[object]]::new()
$missing = [Collections.Generic.List[string]]::new()
$fighterRoot = Join-Path $RepositoryRoot 'app/assets/fighters'
foreach ($file in Get-ChildItem -LiteralPath $fighterRoot -Recurse -File) {
    $relative = $file.FullName.Substring($RepositoryRoot.Length + 1).Replace('\','/')
    $hash = [Convert]::ToHexString([Security.Cryptography.SHA256]::HashData([IO.File]::ReadAllBytes($file.FullName))).ToLowerInvariant()
    $old = $baselineByPath[$relative]
    $state = if ($null -eq $old) { 'added-after-baseline' } elseif ($old.sha256 -ne $hash) { 'modified-after-baseline' } else { 'unchanged' }
    if ($state -eq 'unchanged') { continue }
    $bytes = [IO.File]::ReadAllBytes($file.FullName)
    $width = $null; $height = $null
    if ($file.Extension -eq '.png' -and $bytes.Length -ge 24) {
        $width = ([uint32]$bytes[16]*16777216)+([uint32]$bytes[17]*65536)+([uint32]$bytes[18]*256)+[uint32]$bytes[19]
        $height = ([uint32]$bytes[20]*16777216)+([uint32]$bytes[21]*65536)+([uint32]$bytes[22]*256)+[uint32]$bytes[23]
    }
    $records.Add([pscustomobject]@{
        path = $relative
        state = $state
        bytes = $file.Length
        sha256 = $hash
        dimensions = if ($null -ne $width -and $null -ne $height) { [pscustomobject]@{width=$width;height=$height} } else { $null }
        baselineBytes = if ($old) { $old.bytes } else { $null }
        baselineSha256 = if ($old) { $old.sha256 } else { $null }
        baselineDimensions = if ($old) { $old.dimensions } else { $null }
    })
}
foreach ($record in $baseline.files | Where-Object { $_.path -like 'app/assets/fighters/*' }) {
    if (-not (Test-Path -LiteralPath (Join-Path $RepositoryRoot $record.path))) { $missing.Add($record.path) }
}
$outObject = [pscustomobject]@{
    generatedAt = (Get-Date).ToString('yyyy-MM-ddTHH:mm:ssK')
    baselineManifest = 'ASSET-PRESERVATION-MANIFEST.json'
    baselineCommit = $baseline.sourceCommit
    totalChangedOrNewFiles = $records.Count
    missingBaselineFiles = @($missing)
    files = @($records | Sort-Object path)
}
$outPath = Join-Path $RepositoryRoot 'docs/migration/LOCAL-ASSET-UPDATES.json'
$outObject | ConvertTo-Json -Depth 6 | Set-Content -LiteralPath $outPath -Encoding utf8
Write-Output "Recorded $($records.Count) changed/new fighter files; missing baseline files: $($missing.Count)"
