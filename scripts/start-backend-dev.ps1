[CmdletBinding()]
param(
  [int]$Port = 3000,
  [int]$HealthTimeoutSeconds = 45,
  [switch]$Restart,
  [switch]$SkipDockerDesktop,
  [switch]$SkipMigrate
)

$ErrorActionPreference = 'Stop'

$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$repoRoot = Split-Path -Parent $scriptDir
$backendDir = Join-Path $repoRoot 'backend'
$runtimeDir = Join-Path $repoRoot '.runtime'
$outLog = Join-Path $runtimeDir 'backend.out.log'
$errLog = Join-Path $runtimeDir 'backend.err.log'
$healthUrl = "http://127.0.0.1:${Port}/api/v1/health"

function Write-Step {
  param([Parameter(Mandatory = $true)][string]$Message)
  Write-Host "[backend] $Message"
}

function Test-Command {
  param([Parameter(Mandatory = $true)][string]$Name)
  return [bool](Get-Command $Name -ErrorAction SilentlyContinue)
}

function Invoke-External {
  param(
    [Parameter(Mandatory = $true)][string]$FilePath,
    [Parameter(Mandatory = $true)][string[]]$Arguments,
    [Parameter(Mandatory = $true)][string]$WorkingDirectory,
    [Parameter(Mandatory = $true)][string]$Description
  )

  Write-Step $Description
  Push-Location $WorkingDirectory
  try {
    & $FilePath @Arguments
    if ($LASTEXITCODE -ne 0) {
      throw "$Description failed with exit code $LASTEXITCODE"
    }
  } finally {
    Pop-Location
  }
}

function Test-Health {
  try {
    $response = Invoke-RestMethod -Uri $healthUrl -TimeoutSec 2
    return $response.status -eq 'ok'
  } catch {
    return $false
  }
}

function Wait-Health {
  $deadline = (Get-Date).AddSeconds($HealthTimeoutSeconds)
  while ((Get-Date) -lt $deadline) {
    if (Test-Health) {
      return $true
    }
    Start-Sleep -Seconds 1
  }
  return $false
}

function Get-ListenProcessIds {
  param([Parameter(Mandatory = $true)][int]$LocalPort)

  $connections = Get-NetTCPConnection -State Listen -LocalPort $LocalPort -ErrorAction SilentlyContinue
  return @($connections | Select-Object -ExpandProperty OwningProcess -Unique)
}

function Ensure-Docker {
  if (-not (Test-Command -Name 'docker')) {
    throw 'docker was not found on PATH. Install Docker Desktop or add docker to PATH.'
  }

  $dockerReady = $false
  try {
    docker info --format '{{.ServerVersion}}' | Out-Null
    $dockerReady = $LASTEXITCODE -eq 0
  } catch {
    $dockerReady = $false
  }

  if ($dockerReady) {
    return
  }

  if ($SkipDockerDesktop) {
    throw 'Docker is not ready and -SkipDockerDesktop was set.'
  }

  $dockerDesktopPath = 'E:\Software\Docker\Docker Desktop.exe'
  if (-not (Test-Path -LiteralPath $dockerDesktopPath)) {
    $dockerDesktopCommand = Get-Command 'Docker Desktop.exe' -ErrorAction SilentlyContinue
    if ($dockerDesktopCommand) {
      $dockerDesktopPath = $dockerDesktopCommand.Source
    }
  }

  if (-not (Test-Path -LiteralPath $dockerDesktopPath)) {
    throw 'Docker is not ready and Docker Desktop.exe was not found.'
  }

  Write-Step 'starting Docker Desktop'
  Start-Process -FilePath $dockerDesktopPath -WindowStyle Hidden

  $deadline = (Get-Date).AddSeconds(90)
  do {
    Start-Sleep -Seconds 3
    try {
      docker info --format '{{.ServerVersion}}' | Out-Null
      if ($LASTEXITCODE -eq 0) {
        return
      }
    } catch {
      # Keep waiting until the deadline.
    }
  } while ((Get-Date) -lt $deadline)

  throw 'Docker Desktop did not become ready within 90 seconds.'
}

if (-not (Test-Path -LiteralPath $backendDir)) {
  throw "Backend directory not found: $backendDir"
}

if (-not (Test-Path -LiteralPath (Join-Path $backendDir 'node_modules'))) {
  throw 'backend/node_modules is missing. Run dependency installation first, for example: corepack pnpm --dir backend install'
}

if (-not (Test-Path -LiteralPath (Join-Path $backendDir '.env'))) {
  throw 'backend/.env is missing. Copy backend/.env.example to backend/.env and adjust local values first.'
}

New-Item -ItemType Directory -Force -Path $runtimeDir | Out-Null

if (Test-Health) {
  Write-Step "already running: $healthUrl"
  exit 0
}

$listeningPids = Get-ListenProcessIds -LocalPort $Port
if ($listeningPids.Count -gt 0) {
  if (-not $Restart) {
    $pidText = $listeningPids -join ', '
    throw "Port $Port is already in use by process id(s): $pidText. Rerun with -Restart to stop them first."
  }

  foreach ($processId in $listeningPids) {
    Write-Step "stopping process $processId on port $Port"
    Stop-Process -Id $processId -Force
  }
  Start-Sleep -Seconds 1
}

Ensure-Docker

Invoke-External `
  -FilePath 'docker' `
  -Arguments @('compose', 'up', '-d', 'postgres', 'minio') `
  -WorkingDirectory $repoRoot `
  -Description 'starting postgres and minio'

if (-not $SkipMigrate) {
  Invoke-External `
    -FilePath 'cmd.exe' `
    -Arguments @('/c', 'node_modules\.bin\prisma.cmd', 'migrate', 'deploy') `
    -WorkingDirectory $backendDir `
    -Description 'applying database migrations'
}

$nestCli = Join-Path $backendDir 'node_modules/@nestjs/cli/bin/nest.js'
if (-not (Test-Path -LiteralPath $nestCli)) {
  throw "Nest CLI entry not found: $nestCli"
}

Write-Step "starting Nest dev server on port $Port"
$env:PORT = [string]$Port
$backendProcess = Start-Process `
  -FilePath 'node.exe' `
  -ArgumentList @('-r', 'dotenv/config', $nestCli, 'start', '--watch') `
  -WorkingDirectory $backendDir `
  -RedirectStandardOutput $outLog `
  -RedirectStandardError $errLog `
  -WindowStyle Hidden `
  -PassThru

Write-Step "started process $($backendProcess.Id); logs: $outLog / $errLog"

if (-not (Wait-Health)) {
  Write-Warning "Backend did not pass health check within $HealthTimeoutSeconds seconds."
  Write-Warning "Inspect logs: $outLog and $errLog"
  exit 1
}

Write-Step "healthy: $healthUrl"
Write-Step "Swagger: http://127.0.0.1:${Port}/api/docs"

