[CmdletBinding()]
param(
  [string]$ApiBaseUrl,
  [string]$AssetBaseUrl,
  [string]$IpAddress,
  [int]$Port = 3000,
  [switch]$Local,
  [switch]$Watch,
  [switch]$TypeCheck,
  [switch]$Lint,
  [switch]$NoMockLogin,
  [switch]$NoAllowLocalApiBaseUrl
)

$ErrorActionPreference = 'Stop'

$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$repoRoot = Split-Path -Parent $scriptDir
$frontendDir = Join-Path $repoRoot 'frontend'
$defaultProductionApiBaseUrl = 'https://love.13142021.xyz/api/v1'

function Get-PreferredLanIp {
  $addresses = Get-NetIPAddress -AddressFamily IPv4 |
    Where-Object {
      $_.IPAddress -notlike '127.*' -and
      $_.IPAddress -notlike '169.254.*' -and
      $_.IPAddress -notlike '0.*' -and
      $_.AddressState -ne 'Deprecated'
    }

  if (-not $addresses) {
    throw 'No non-loopback IPv4 address found. Pass -ApiBaseUrl or -IpAddress.'
  }

  $ranked = foreach ($address in $addresses) {
    $rank = 1
    if ($address.InterfaceAlias -match 'vEthernet|Virtual|Tailscale|VMware|VirtualBox|Loopback') {
      $rank = 2
    } elseif ($address.InterfaceAlias -match 'WLAN|Wi-Fi|Wireless|Ethernet') {
      $rank = 0
    }

    [pscustomobject]@{
      IPAddress = $address.IPAddress
      InterfaceAlias = $address.InterfaceAlias
      Rank = $rank
    }
  }

  return ($ranked | Sort-Object Rank, InterfaceAlias, IPAddress | Select-Object -First 1).IPAddress
}

function Invoke-FrontendBin {
  param(
    [Parameter(Mandatory = $true)][string]$Command,
    [Parameter(Mandatory = $true)][string[]]$Arguments
  )

  $cmdPath = Join-Path $frontendDir "node_modules/.bin/$Command.cmd"
  if (-not (Test-Path -LiteralPath $cmdPath)) {
    throw "Missing frontend binary: $cmdPath. Run dependency install in frontend first."
  }

  & $cmdPath @Arguments
  if ($LASTEXITCODE -ne 0) {
    throw "$Command failed with exit code $LASTEXITCODE"
  }
}

function Test-LocalApiBaseUrl {
  param([Parameter(Mandatory = $true)][string]$Value)

  try {
    $hostName = ([System.Uri]$Value).Host.ToLowerInvariant()
  } catch {
    return $false
  }

  if ($hostName -eq 'localhost' -or $hostName -eq '127.0.0.1') {
    return $true
  }

  $rawParts = $hostName.Split('.')
  if ($rawParts.Count -ne 4) {
    return $false
  }

  $parts = foreach ($rawPart in $rawParts) {
    $number = 0
    if (-not [int]::TryParse($rawPart, [ref]$number)) {
      return $false
    }

    if ($number -lt 0 -or $number -gt 255) {
      return $false
    }

    $number
  }

  return $parts[0] -eq 10 -or
    ($parts[0] -eq 172 -and $parts[1] -ge 16 -and $parts[1] -le 31) -or
    ($parts[0] -eq 192 -and $parts[1] -eq 168)
}

if (-not (Test-Path -LiteralPath $frontendDir)) {
  throw "Frontend directory not found: $frontendDir"
}

if (-not $ApiBaseUrl) {
  if ($Local -or $IpAddress) {
    if (-not $IpAddress) {
      $IpAddress = Get-PreferredLanIp
    }
    $ApiBaseUrl = "http://${IpAddress}:${Port}/api/v1"
  } else {
    $ApiBaseUrl = $defaultProductionApiBaseUrl
  }
} elseif ($Local) {
  throw 'Do not combine -Local with -ApiBaseUrl. Use -IpAddress with -Local, or pass only -ApiBaseUrl.'
}

$isLocalApiBaseUrl = Test-LocalApiBaseUrl -Value $ApiBaseUrl

if ($Local -and -not $IpAddress) {
    $IpAddress = Get-PreferredLanIp
  $ApiBaseUrl = "http://${IpAddress}:${Port}/api/v1"
  $isLocalApiBaseUrl = $true
}

$previousApiBaseUrl = $env:TARO_APP_API_BASE_URL
$previousAssetBaseUrl = $env:TARO_APP_ASSET_BASE_URL
$previousAllowLocalApiBaseUrl = $env:TARO_APP_ALLOW_LOCAL_API_BASE_URL
$previousEnableMockLogin = $env:TARO_APP_ENABLE_MOCK_LOGIN

try {
  $env:TARO_APP_API_BASE_URL = $ApiBaseUrl
  if ($AssetBaseUrl) {
    $env:TARO_APP_ASSET_BASE_URL = $AssetBaseUrl.TrimEnd('/')
  } else {
    Remove-Item Env:TARO_APP_ASSET_BASE_URL -ErrorAction SilentlyContinue
  }
  $env:TARO_APP_ALLOW_LOCAL_API_BASE_URL = if ($NoAllowLocalApiBaseUrl -or -not $isLocalApiBaseUrl) { 'false' } else { 'true' }
  $env:TARO_APP_ENABLE_MOCK_LOGIN = if ($NoMockLogin -or -not $isLocalApiBaseUrl) { 'false' } else { 'true' }

  Write-Host 'Mini-program WeApp build'
  Write-Host "  API base URL:              $env:TARO_APP_API_BASE_URL"
  Write-Host "  Asset base URL:            $env:TARO_APP_ASSET_BASE_URL"
  Write-Host "  Local debug API:           $isLocalApiBaseUrl"
  Write-Host "  Allow local API base URL:  $env:TARO_APP_ALLOW_LOCAL_API_BASE_URL"
  Write-Host "  Enable mock login:         $env:TARO_APP_ENABLE_MOCK_LOGIN"
  Write-Host "  Watch mode:                $Watch"
  Write-Host ''

  Push-Location $frontendDir
  try {
    if ($TypeCheck) {
      Invoke-FrontendBin -Command 'tsc' -Arguments @('--noEmit', '--skipLibCheck')
    }

    if ($Lint) {
      Invoke-FrontendBin -Command 'eslint' -Arguments @('src', '--ext', '.ts,.vue')
    }

    $buildArgs = @('build', '--type', 'weapp')
    if ($Watch) {
      $buildArgs += '--watch'
    }
    Invoke-FrontendBin -Command 'taro' -Arguments $buildArgs
  } finally {
    Pop-Location
  }
} finally {
  if ($null -eq $previousApiBaseUrl) {
    Remove-Item Env:TARO_APP_API_BASE_URL -ErrorAction SilentlyContinue
  } else {
    $env:TARO_APP_API_BASE_URL = $previousApiBaseUrl
  }

  if ($null -eq $previousAssetBaseUrl) {
    Remove-Item Env:TARO_APP_ASSET_BASE_URL -ErrorAction SilentlyContinue
  } else {
    $env:TARO_APP_ASSET_BASE_URL = $previousAssetBaseUrl
  }

  if ($null -eq $previousAllowLocalApiBaseUrl) {
    Remove-Item Env:TARO_APP_ALLOW_LOCAL_API_BASE_URL -ErrorAction SilentlyContinue
  } else {
    $env:TARO_APP_ALLOW_LOCAL_API_BASE_URL = $previousAllowLocalApiBaseUrl
  }

  if ($null -eq $previousEnableMockLogin) {
    Remove-Item Env:TARO_APP_ENABLE_MOCK_LOGIN -ErrorAction SilentlyContinue
  } else {
    $env:TARO_APP_ENABLE_MOCK_LOGIN = $previousEnableMockLogin
  }
}
