#!/usr/bin/env bash
# scripts/deploy-backend.sh
# One-click backend rebuild and redeploy.
# Usage: bash scripts/deploy-backend.sh

set -euo pipefail

cd "$(dirname "$0")/.."

IMAGE_NAME="mneu-backend-backend-api"
CONTAINER_NAME="${IMAGE_NAME}-1"
NETWORK_NAME="mneu-backend_couple-meal"
ENV_FILE="backend/.env"

echo "=== 1. Build backend image ==="
docker build -t "${IMAGE_NAME}:latest" backend/

echo "=== 2. Stop old container ==="
docker rm -f "${CONTAINER_NAME}" 2>/dev/null || true

echo "=== 3. Start new container ==="
docker run -d \
  --name "${CONTAINER_NAME}" \
  --restart unless-stopped \
  --network "${NETWORK_NAME}" \
  --env-file "${ENV_FILE}" \
  -e "DATABASE_URL=postgresql://couple_meal:couple_meal_password@postgres:5432/couple_meal?schema=public" \
  -e "S3_ENDPOINT=http://minio:9000" \
  -p 3000:3000 \
  "${IMAGE_NAME}:latest"

echo "=== 4. Wait for health check ==="
for i in $(seq 1 10); do
  sleep 2
  status=$(curl -s -o /dev/null -w "%{http_code}" http://localhost:3000/api/v1/health 2>/dev/null || true)
  if [ "$status" = "200" ]; then
    echo "OK - API health returned 200"
    exit 0
  fi
  echo "  attempt $i: status=$status"
done

echo "WARNING: health check did not return 200"
docker logs --tail 10 "${CONTAINER_NAME}"
exit 1
