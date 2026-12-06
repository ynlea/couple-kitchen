#!/usr/bin/env bash
# Run on yueya: pull ACR images, retag to compose names, recreate containers.
# Required env:
#   ACR_REGISTRY  e.g. crpi-xxx.cn-guangzhou.personal.cr.aliyuncs.com
#   ACR_NAMESPACE e.g. couple-kitchen
#   ACR_USERNAME / ACR_PASSWORD
#   IMAGE_TAG     e.g. backend-v1.2.0
#   DEPLOY_SCOPE  backend (admin-web 已于 v1.2.0 下线归档)
# Optional:
#   COMPOSE_DIR   default /home/ubuntu/couple-kitchen
#   COMPOSE_FILE  default docker-compose.yueya.yml
#   PROJECT_NAME  default mneu-backend

set -euo pipefail

COMPOSE_DIR="${COMPOSE_DIR:-/home/ubuntu/couple-kitchen}"
COMPOSE_FILE="${COMPOSE_FILE:-docker-compose.yueya.yml}"
PROJECT_NAME="${PROJECT_NAME:-mneu-backend}"

: "${ACR_REGISTRY:?ACR_REGISTRY required}"
: "${ACR_NAMESPACE:?ACR_NAMESPACE required}"
: "${ACR_USERNAME:?ACR_USERNAME required}"
: "${ACR_PASSWORD:?ACR_PASSWORD required}"
: "${IMAGE_TAG:?IMAGE_TAG required}"
: "${DEPLOY_SCOPE:?DEPLOY_SCOPE required}"

if ! command -v docker >/dev/null 2>&1; then
  echo "docker not found" >&2
  exit 1
fi

if docker info >/dev/null 2>&1; then
  DOCKER=(docker)
elif sudo docker info >/dev/null 2>&1; then
  DOCKER=(sudo docker)
else
  echo "cannot access docker daemon" >&2
  exit 1
fi

compose() {
  "${DOCKER[@]}" compose -f "${COMPOSE_DIR}/${COMPOSE_FILE}" -p "${PROJECT_NAME}" "$@"
}

echo "=== login container registry ==="
echo "${ACR_PASSWORD}" | "${DOCKER[@]}" login --username "${ACR_USERNAME}" --password-stdin "${ACR_REGISTRY}"

pull_and_tag() {
  local remote_name="$1"
  local local_name="$2"
  local remote_ref="${ACR_REGISTRY}/${ACR_NAMESPACE}/${remote_name}:${IMAGE_TAG}"
  echo "=== pull ${remote_name}:${IMAGE_TAG} ==="
  "${DOCKER[@]}" pull "${remote_ref}"
  echo "=== tag ${remote_name}:${IMAGE_TAG} -> ${local_name} ==="
  "${DOCKER[@]}" tag "${remote_ref}" "${local_name}"
}

deploy_backend() {
  pull_and_tag backend-api mneu-backend-backend-api:latest
  echo "=== prisma migrate deploy ==="
  compose run --rm --no-deps backend-api ./node_modules/.bin/prisma migrate deploy
  echo "=== recreate backend-api ==="
  compose up -d --no-deps --force-recreate backend-api
  echo "=== health backend ==="
  for i in 1 2 3 4 5 6 7 8 9 10 11 12; do
    if curl -fsS "http://127.0.0.1:3000/api/v1/health" >/dev/null; then
      curl -fsS "http://127.0.0.1:3000/api/v1/health"
      echo
      return 0
    fi
    sleep 5
  done
  echo "backend health check failed" >&2
  exit 1
}

case "${DEPLOY_SCOPE}" in
  backend) deploy_backend ;;
  *)
    echo "unknown DEPLOY_SCOPE=${DEPLOY_SCOPE}" >&2
    exit 1
    ;;
esac

echo "=== deploy done scope=${DEPLOY_SCOPE} tag=${IMAGE_TAG} ==="
