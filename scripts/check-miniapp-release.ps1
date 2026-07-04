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

$artifactFiles = Get-ChildItem -LiteralPath $resolvedDistPath -Recurse -File -Include *.js,*.json,*.wxml,*.wxss

$apiPatterns = @(
  'api\.example\.com',
  'localhost',
  '127\.0\.0\.1',
  '10\.(?:\d{1,3}\.){2}\d{1,3}',
  '172\.(?:1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3}',
  '192\.168\.\d{1,3}\.\d{1,3}'
)
$combinedApiPattern = $apiPatterns -join '|'

$apiMatches = $artifactFiles | Select-String -Pattern $combinedApiPattern -AllMatches

if ($apiMatches) {
  Write-Error "Forbidden API base URL fragments found in mini-program dist:"
  $apiMatches | Select-Object -First 20 | ForEach-Object {
    Write-Error "  $($_.Path):$($_.LineNumber): $($_.Line.Trim())"
  }
  exit 1
}

$mockLoginPatterns = @(
  '本地调试登录',
  'local-dev-user-one',
  'mockOpenid',
  'TARO_APP_ENABLE_MOCK_LOGIN'
)
$combinedMockLoginPattern = $mockLoginPatterns -join '|'
$mockLoginMatches = $artifactFiles | Select-String -Pattern $combinedMockLoginPattern -AllMatches

if ($mockLoginMatches) {
  Write-Error "Forbidden mock login fragments found in mini-program dist:"
  $mockLoginMatches | Select-Object -First 20 | ForEach-Object {
    Write-Error "  $($_.Path):$($_.LineNumber): $($_.Line.Trim())"
  }
  exit 1
}

Write-Host "[ok] Mini-program dist has no placeholder, localhost, or LAN API URLs."
Write-Host "[ok] Mini-program dist has no local mock login fragments."
