param(
    [Parameter(Mandatory)][string]$Directory,
    [Parameter(Mandatory)][ValidatePattern('^[0-9a-f]{40}$')][string]$ExpectedCommit
)

$ErrorActionPreference = "Stop"
$root = (Resolve-Path -LiteralPath $Directory).Path
$manifest = Get-Content -LiteralPath (Join-Path $root "frontend-manifest.json") -Raw | ConvertFrom-Json
if ($manifest.gitSha -cne $ExpectedCommit -or $manifest.entry -cne 'index.html' -or !$manifest.files.Count) {
    throw "Expected a ClientApp build from commit $ExpectedCommit with an index.html entry."
}

# Match names exactly, including on case-insensitive build hosts. Only hash files under the selected root.
$expected = [System.Collections.Generic.Dictionary[string,string]]::new([StringComparer]::Ordinal)
foreach ($file in $manifest.files) {
    $expected.Add($file.path, $file.sha256)
}
if (!$expected.ContainsKey('index.html')) { throw "Missing index.html in frontend manifest." }
foreach ($file in Get-ChildItem -LiteralPath $root -Recurse -File -Force) {
    $relative = [IO.Path]::GetRelativePath($root, $file.FullName).Replace('\', '/')
    if ($relative -ceq 'frontend-manifest.json') { continue }
    if (!$expected.ContainsKey($relative)) { throw "Unexpected frontend file: $relative" }
    if ((Get-FileHash -LiteralPath $file.FullName -Algorithm SHA256).Hash -ne $expected[$relative]) {
        throw "Frontend digest mismatch: $relative"
    }
    [void]$expected.Remove($relative)
}
if ($expected.Count) { throw "Missing frontend files: $($expected.Count)" }
