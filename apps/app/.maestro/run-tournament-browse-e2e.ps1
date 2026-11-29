param()

$envFile = Join-Path $PSScriptRoot "..\.env.local"
if (-not (Test-Path $envFile)) {
  throw "Missing $envFile. Add MAESTRO_TEST_PASSWORD to apps/app/.env.local."
}

$passwordLine = Get-Content $envFile |
  Where-Object { $_ -match "^MAESTRO_TEST_PASSWORD=" } |
  Select-Object -First 1
$TestPassword = if ($passwordLine) {
  ($passwordLine -replace "^MAESTRO_TEST_PASSWORD=", "").Trim().Trim('"')
} else {
  ""
}

if (-not $TestPassword) {
  throw "MAESTRO_TEST_PASSWORD is missing from $envFile."
}

# Adds the test tournament to the local database.
Push-Location (Join-Path $PSScriptRoot "..\..\api")
& node --env-file=.env scripts/seed-e2e-tournament.ts
$seedExit = $LASTEXITCODE
Pop-Location
if ($seedExit -ne 0) {
  exit $seedExit
}

$testEmail = if ($env:MAESTRO_TEST_EMAIL) { $env:MAESTRO_TEST_EMAIL } else { "rally.volleyball.maestro+1@gmail.com" }
$env:MAESTRO_TEST_EMAIL = $testEmail
$env:MAESTRO_TEST_PASSWORD = $TestPassword

Write-Host "Running Maestro tournament browsing test with $testEmail"
& maestro test .maestro\tournament-browse.yaml
exit $LASTEXITCODE
