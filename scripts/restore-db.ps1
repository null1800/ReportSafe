param(
  [Parameter(Mandatory = $true)]
  [string]$BackupFile
)

$ErrorActionPreference = "Stop"

if (-not (Test-Path -LiteralPath $BackupFile)) {
  throw "Backup file not found: $BackupFile"
}

$confirm = Read-Host "Restore $BackupFile into reportsafe? This replaces the current database (yes/no)"
if ($confirm.Trim().ToLowerInvariant() -ne "yes") {
  Write-Host "Restore cancelled."
  exit 0
}

& cmd.exe /d /c "docker exec -i reportsafe-postgres pg_restore -U reportsafe -d reportsafe --clean --if-exists < ""$BackupFile"""
if ($LASTEXITCODE -ne 0) {
  throw "Database restore failed."
}

Write-Host "Database restore completed."
