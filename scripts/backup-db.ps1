param(
  [string]$OutputDirectory = ".\backups"
)

$ErrorActionPreference = "Stop"

New-Item -ItemType Directory -Force -Path $OutputDirectory | Out-Null
$timestamp = Get-Date -Format "yyyyMMdd-HHmmss"
$output = Join-Path $OutputDirectory "reportsafe-$timestamp.sql"

& cmd.exe /d /c "docker exec reportsafe-postgres pg_dump -U reportsafe -d reportsafe -Fc > ""$output"""
if ($LASTEXITCODE -ne 0) {
  throw "Database backup failed."
}

Write-Host "Database backup created: $output"
