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
POSTGRES_CONTAINER="${POSTGRES_CONTAINER:-mneu-backend-postgres-1}"
BACKUP_DIR="${BACKUP_DIR:-.runtime/database-backups}"
DATABASE_URL="postgresql://couple_meal:couple_meal_password@postgres:5432/couple_meal?schema=public"
BACKUP_FILE="${BACKUP_DIR}/couple-meal-$(date -u +%Y%m%dT%H%M%SZ).dump"
DEPLOY_STAMP="$(date -u +%Y%m%dT%H%M%SZ)"

echo "=== 1. Build backend image ==="
docker build -t "${IMAGE_NAME}:latest" backend/

if docker inspect "${CONTAINER_NAME}" >/dev/null 2>&1; then
  PREVIOUS_IMAGE_ID="$(docker inspect --format '{{.Image}}' "${CONTAINER_NAME}")"
  ROLLBACK_TAG="${IMAGE_NAME}:rollback-${DEPLOY_STAMP}"
  if docker image inspect "${PREVIOUS_IMAGE_ID}" >/dev/null 2>&1; then
    docker tag "${PREVIOUS_IMAGE_ID}" "${ROLLBACK_TAG}"
    echo "Rollback image saved: ${ROLLBACK_TAG}"
  elif docker commit "${CONTAINER_NAME}" "${ROLLBACK_TAG}" >/dev/null 2>&1; then
    echo "Rollback image saved from running container: ${ROLLBACK_TAG}"
  else
    echo "WARNING: previous image content is unavailable; keeping existing rollback tags"
  fi
fi

echo "=== 2. Back up PostgreSQL ==="
mkdir -p "${BACKUP_DIR}"
docker exec "${POSTGRES_CONTAINER}" pg_dump \
  --username couple_meal \
  --dbname couple_meal \
  --format custom > "${BACKUP_FILE}"
if [ ! -s "${BACKUP_FILE}" ]; then
  echo "ERROR: database backup is empty: ${BACKUP_FILE}"
  exit 1
fi
echo "Backup saved: ${BACKUP_FILE}"

echo "=== 3. Apply Prisma migrations ==="
docker run --rm \
  --network "${NETWORK_NAME}" \
  --env-file "${ENV_FILE}" \
  -e "DATABASE_URL=${DATABASE_URL}" \
  "${IMAGE_NAME}:latest" \
  ./node_modules/.bin/prisma migrate deploy

echo "=== 4. Stop old container ==="
docker rm -f "${CONTAINER_NAME}" 2>/dev/null || true

echo "=== 5. Start new container ==="
docker run -d \
  --name "${CONTAINER_NAME}" \
  --restart unless-stopped \
  --network "${NETWORK_NAME}" \
  --env-file "${ENV_FILE}" \
  -e "DATABASE_URL=${DATABASE_URL}" \
  -e "S3_ENDPOINT=http://minio:9000" \
  -p 3000:3000 \
  "${IMAGE_NAME}:latest"

echo "=== 6. Wait for health check ==="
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
