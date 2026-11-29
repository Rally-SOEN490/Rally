# Copyright (c) 2026 Rally. All rights reserved.
# AI contribution: 50% or more AI-generated

param()

$envFile = Join-Path $PSScriptRoot "..\.env.local"
if (-not (Test-Path $envFile)) {
  throw "Missing $envFile. Add MAESTRO_TEST_PASSWORD to apps/app/.env.local."
}

$passwordLine = Get-Content $envFile |
  Where-Object { $_ -match "^MAESTRO_TEST_PASSWORD=" } |
  Select-Object -First 1
$testPassword = if ($passwordLine) {
  ($passwordLine -replace "^MAESTRO_TEST_PASSWORD=", "").Trim().Trim('"')
} else {
  ""
}

if (-not $testPassword) {
  throw "MAESTRO_TEST_PASSWORD is missing from $envFile."
}

$emailLine = Get-Content $envFile |
  Where-Object { $_ -match "^MAESTRO_TEST_EMAIL=" } |
  Select-Object -First 1
$testEmail = if ($emailLine) {
  ($emailLine -replace "^MAESTRO_TEST_EMAIL=", "").Trim().Trim('"')
} else {
  "rally.volleyball.maestro+1@gmail.com"
}

$env:MAESTRO_TEST_EMAIL = $testEmail
$env:MAESTRO_TEST_PASSWORD = $testPassword

Write-Host "Running Maestro player directory search with $testEmail"
& maestro test .maestro\player-directory-search.yaml
exit $LASTEXITCODE
