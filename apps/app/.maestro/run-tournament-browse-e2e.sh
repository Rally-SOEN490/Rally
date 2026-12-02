#!/usr/bin/env bash
# AI declaration:
# 50% or more AI-generated

# Adds the test tournament to the local database, then runs the browsing flow.
# Run it from apps/app. Set MAESTRO_TEST_EMAIL to use another account that has
# a Rally profile in your database.
set -euo pipefail

here="$(cd "$(dirname "$0")" && pwd)"
env_file="$here/../.env.local"
password="${MAESTRO_TEST_PASSWORD:-}"
if [ -z "$password" ] && [ -f "$env_file" ]; then
  password="$(grep -m1 '^MAESTRO_TEST_PASSWORD=' "$env_file" | cut -d= -f2- | tr -d '"' | xargs || true)"
fi
if [ -z "$password" ]; then
  echo "MAESTRO_TEST_PASSWORD is missing from $env_file." >&2
  exit 1
fi

(cd "$here/../../api" && node --env-file=.env scripts/seed-e2e-tournament.ts)

export MAESTRO_TEST_EMAIL="${MAESTRO_TEST_EMAIL:-rally.volleyball.maestro+1@gmail.com}"
export MAESTRO_TEST_PASSWORD="$password"

echo "Running Maestro tournament browsing test with $MAESTRO_TEST_EMAIL"
maestro test "$here/tournament-browse.yaml"
