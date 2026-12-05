param(
  [switch]$Execute,
  [string]$Root = (Split-Path -Parent $PSScriptRoot)
)

$ErrorActionPreference = 'Stop'
$innerName = 'HIGH-TIMES-JOURNAL'
$launcherName = 'Launch High Times Tradings.bat'
$targetDir = Join-Path $Root $innerName

if (Test-Path (Join-Path $targetDir 'package.json')) {
  Write-Host "Already organized: $targetDir\package.json exists."
  exit 0
}

if (-not (Test-Path (Join-Path $Root 'package.json'))) {
  throw "Expected package.json in $Root. Aborting."
}

$items = Get-ChildItem -LiteralPath $Root -Force | Where-Object {
  $_.Name -ne $innerName -and $_.Name -ne $launcherName
}

Write-Host "Root: $Root"
Write-Host "Target inner folder: $targetDir"
Write-Host ("Mode: " + ($(if ($Execute) { 'EXECUTE' } else { 'DRY-RUN (pass -Execute to apply)' })))
Write-Host "Items to move ($($items.Count)):"
foreach ($item in $items) {
  Write-Host "  - $($item.Name)"
}

if (-not $Execute) {
  exit 0
}

New-Item -ItemType Directory -Path $targetDir -Force | Out-Null
foreach ($item in $items) {
  $dest = Join-Path $targetDir $item.Name
  Move-Item -LiteralPath $item.FullName -Destination $dest
}

if (-not (Test-Path (Join-Path $targetDir 'package.json'))) {
  throw "Verification failed: $targetDir\package.json not found after move."
}

Write-Host "Organization complete. Launcher remains at: $(Join-Path $Root $launcherName)"
