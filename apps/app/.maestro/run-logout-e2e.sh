#!/usr/bin/env bash
# AI declaration:
# 50% or more AI-generated

# macOS and Linux version of run-logout-e2e.ps1. Run it from apps/app.
set -euo pipefail

env_file="$(dirname "$0")/../.env.local"
password="${MAESTRO_TEST_PASSWORD:-}"
if [ -z "$password" ] && [ -f "$env_file" ]; then
  password="$(grep -m1 '^MAESTRO_TEST_PASSWORD=' "$env_file" | cut -d= -f2- | tr -d '"' | xargs || true)"
fi
if [ -z "$password" ]; then
  echo "MAESTRO_TEST_PASSWORD is missing from $env_file." >&2
  exit 1
fi

# Set MAESTRO_TEST_EMAIL to use another account that has a Rally profile in your database.
export MAESTRO_TEST_EMAIL="${MAESTRO_TEST_EMAIL:-rally.volleyball.maestro+1@gmail.com}"
export MAESTRO_TEST_PASSWORD="$password"

echo "Running Maestro logout test with $MAESTRO_TEST_EMAIL"
maestro test "$(dirname "$0")/logout.yaml"
