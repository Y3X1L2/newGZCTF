param(
    [string]$Configuration = "Release",
    [string]$ReleaseId = "phase9-$(Get-Date -Format 'yyyyMMdd-HHmmss')",
    [string]$OutputRoot = "artifacts/releases",
    [switch]$SkipPublish,
    [string]$FrontendArtifactDir
)

$ErrorActionPreference = "Stop"
$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot "../..")).Path
$sourceCommit = (& git -C $repoRoot rev-parse HEAD).Trim()
$releaseRoot = Join-Path $repoRoot (Join-Path $OutputRoot $ReleaseId)
$publishRoot = Join-Path $releaseRoot "publish"
$archivePath = Join-Path $releaseRoot "$ReleaseId.tar.gz"
$manifestPath = Join-Path $releaseRoot "release-manifest.json"

$frontendArgs = @()
if ($FrontendArtifactDir) {
    if ($SkipPublish) { throw "FrontendArtifactDir requires publishing." }
    $webRoot = (Resolve-Path -LiteralPath $FrontendArtifactDir).Path
    $web = Get-Content -LiteralPath (Join-Path $webRoot "frontend-manifest.json") -Raw | ConvertFrom-Json
    if ($web.gitSha -notmatch '^[0-9a-f]{40}$' -or $web.entry -ne 'index.html' -or !$web.files.Count) {
        throw "Expected a versioned frontend build with an index.html entry."
    }
    $frontendArgs = @("-p:FrontendBuildMode=Artifact", "-p:FrontendArtifactDir=$webRoot/")
}

if (Test-Path $releaseRoot) {
    throw "Release directory already exists: $releaseRoot"
}
New-Item -ItemType Directory -Path $publishRoot -Force | Out-Null

if (-not $SkipPublish) {
    & dotnet restore (Join-Path $repoRoot "src/GZCTF/GZCTF.csproj") -r linux-x64
    if ($LASTEXITCODE -ne 0) { throw "dotnet restore failed with exit code $LASTEXITCODE" }
    & dotnet publish (Join-Path $repoRoot "src/GZCTF/GZCTF.csproj") `
        -c $Configuration --no-restore -r linux-x64 --self-contained false `
        -p:DebugType=None -p:DebugSymbols=false @frontendArgs `
        -o $publishRoot
    if ($LASTEXITCODE -ne 0) { throw "dotnet publish failed with exit code $LASTEXITCODE" }

    # The release must carry its own migration runner. Production hosts only receive
    # published artifacts, so applying migrations cannot depend on an installed SDK.
    & dotnet build (Join-Path $repoRoot "src/GZCTF/GZCTF.csproj") `
        -c Migration --no-restore
    if ($LASTEXITCODE -ne 0) { throw "migration build failed with exit code $LASTEXITCODE" }
    $migrationBundle = Join-Path $publishRoot "efbundle"
    & dotnet ef migrations bundle `
        --project (Join-Path $repoRoot "src/GZCTF/GZCTF.csproj") `
        --startup-project (Join-Path $repoRoot "src/GZCTF/GZCTF.csproj") `
        --configuration Migration --no-build --target-runtime linux-x64 --self-contained `
        --output $migrationBundle --force
    if ($LASTEXITCODE -ne 0) { throw "EF migration bundle failed with exit code $LASTEXITCODE" }
}

$required = @(
    "GZCTF",
    "GZCTF.dll",
    "efbundle",
    "agent/gzctf-agent",
    "agent/guest-supervisor/linux-x64/gzctf-guest-supervisor",
    "agent/guest-supervisor/win-x64/gzctf-guest-supervisor.exe"
)
foreach ($relative in $required) {
    if (-not (Test-Path (Join-Path $publishRoot $relative) -PathType Leaf)) {
        throw "Required release artifact is missing: $relative"
    }
}

$files = Get-ChildItem $publishRoot -Recurse -File -Force | Sort-Object FullName | ForEach-Object {
    $relative = $_.FullName.Substring($publishRoot.Length).TrimStart('\', '/').Replace('\', '/')
    [ordered]@{
        path = $relative
        size = $_.Length
        sha256 = (Get-FileHash $_.FullName -Algorithm SHA256).Hash.ToLowerInvariant()
    }
}
if ($FrontendArtifactDir) {
    $publishedWeb = @{}
    foreach ($file in $files) {
        if ($file.path.StartsWith("wwwroot/")) { $publishedWeb[$file.path.Substring(8)] = $file.sha256 }
    }
    foreach ($file in $web.files) {
        if ($publishedWeb[$file.path] -ne $file.sha256) { throw "Frontend mismatch: $($file.path)" }
    }
    if (!$publishedWeb.ContainsKey("index.html") -or !$publishedWeb.ContainsKey("frontend-manifest.json") -or
        $publishedWeb.Keys.Where({ $_.StartsWith("static/") }).Count -ne
        $web.files.Where({ $_.path.StartsWith("static/") }).Count) {
        throw "Published Web root does not match the selected frontend."
    }
}
if ((& git -C $repoRoot rev-parse HEAD).Trim() -ne $sourceCommit) {
    throw "The source revision changed during packaging. Rebuild from a single commit."
}
$manifest = [ordered]@{
    schemaVersion = 1
    releaseId = $ReleaseId
    gitCommit = $sourceCommit
    createdAt = [DateTimeOffset]::UtcNow.ToString("O")
    files = @($files)
}
if ($FrontendArtifactDir) { $manifest.frontendGitCommit = $web.gitSha }
$manifestJson = $manifest | ConvertTo-Json -Depth 6
[IO.File]::WriteAllText($manifestPath, $manifestJson, [Text.UTF8Encoding]::new($false))
Copy-Item $manifestPath (Join-Path $publishRoot "release-manifest.json")

& tar -C $publishRoot -czf $archivePath .
if ($LASTEXITCODE -ne 0) { throw "tar failed with exit code $LASTEXITCODE" }
$archiveSha = (Get-FileHash $archivePath -Algorithm SHA256).Hash.ToLowerInvariant()

[ordered]@{
    releaseId = $ReleaseId
    archive = $archivePath
    archiveSha256 = $archiveSha
    manifest = $manifestPath
    fileCount = $files.Count
} | ConvertTo-Json -Depth 4
