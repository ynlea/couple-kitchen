#!/usr/bin/env bash
# Read-only smoke checks for the deployed couple-journal API.
# Usage: ACCESS_TOKEN=... API_BASE_URL=https://love.example/api/v1 bash scripts/smoke-journal-api.sh

set -euo pipefail

API_BASE_URL="${API_BASE_URL:-http://127.0.0.1:3001/api/v1}"
: "${ACCESS_TOKEN:?ACCESS_TOKEN is required}"

check_get() {
  local path="$1"
  local label="$2"
  local status
  status=$(curl --silent --show-error --output /dev/null --write-out '%{http_code}' \
    --header "Authorization: Bearer ${ACCESS_TOKEN}" \
    "${API_BASE_URL%/}${path}")
  if [ "${status}" != "200" ]; then
    echo "FAIL ${label}: HTTP ${status}"
    return 1
  fi
  echo "PASS ${label}"
}

check_get '/journal/events?limit=1' 'timeline'
check_get '/journal/weekly/current-preview' 'weekly preview'
check_get '/journal/weekly?limit=1' 'weekly history'
check_get '/journal/wishes' 'date wishes'
check_get '/journal/anniversaries' 'anniversaries'
check_get '/journal/anniversaries/subscription/config' 'anniversary subscription config'
check_get '/journal/anniversaries/notifications/in-app' 'in-app notifications'
check_get '/journal/notes' 'couple notes'
check_get '/journal/memory-exports' 'memory exports'
