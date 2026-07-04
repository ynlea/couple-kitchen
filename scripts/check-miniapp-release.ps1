[CmdletBinding()]
param(
  [string]$DistPath = 'frontend/dist'
)

$ErrorActionPreference = 'Stop'

$repoRoot = Split-Path -Parent $PSScriptRoot
$resolvedDistPath = if ([System.IO.Path]::IsPathRooted($DistPath)) {
  $DistPath
} else {
  Join-Path $repoRoot $DistPath
}

if (-not (Test-Path -LiteralPath $resolvedDistPath)) {
  throw "Mini-program dist path not found: $resolvedDistPath"
}

$patterns = @(
  'api\.example\.com',
  'localhost',
  '127\.0\.0\.1',
  '10\.(?:\d{1,3}\.){2}\d{1,3}',
  '172\.(?:1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3}',
  '192\.168\.\d{1,3}\.\d{1,3}'
)
$combinedPattern = $patterns -join '|'

$matches = Get-ChildItem -LiteralPath $resolvedDistPath -Recurse -File -Include *.js,*.json,*.wxml,*.wxss |
  Select-String -Pattern $combinedPattern -AllMatches

if ($matches) {
  Write-Error "Forbidden API base URL fragments found in mini-program dist:"
  $matches | Select-Object -First 20 | ForEach-Object {
    Write-Error "  $($_.Path):$($_.LineNumber): $($_.Line.Trim())"
  }
  exit 1
}

Write-Host "[ok] Mini-program dist has no placeholder, localhost, or LAN API URLs."
