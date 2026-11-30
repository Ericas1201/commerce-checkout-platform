#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
: "${EC2_HOST:?Define EC2_HOST}"
EC2_USER="${EC2_USER:-ubuntu}"
REMOTE_DIR="${REMOTE_DIR:-/opt/commerce-checkout-platform}"
IMAGE_TAG="${IMAGE_TAG:-$(date +%Y%m%d%H%M%S)}"
DOCKER_PLATFORM="${DOCKER_PLATFORM:-linux/amd64}"

if [[ ! "$IMAGE_TAG" =~ ^[A-Za-z0-9_.-]+$ ]]; then
  echo "IMAGE_TAG contiene caracteres no válidos" >&2
  exit 1
fi

SSH_ARGS=(-o BatchMode=yes -o ConnectTimeout=10)
RSYNC_SSH="ssh -o BatchMode=yes -o ConnectTimeout=10"
if [[ -n "${SSH_KEY:-}" ]]; then
  SSH_ARGS+=(-i "$SSH_KEY")
  RSYNC_SSH="$RSYNC_SSH -i $SSH_KEY"
fi

ssh_cmd() {
  ssh "${SSH_ARGS[@]}" "$EC2_USER@$EC2_HOST" "$@"
}

TEMP_DIR="$(mktemp -d)"
trap 'rm -rf "$TEMP_DIR"' EXIT
IMAGE_ARCHIVE="$TEMP_DIR/backend-images.tar.gz"

echo "Construyendo imágenes $IMAGE_TAG para $DOCKER_PLATFORM..."
docker build --platform "$DOCKER_PLATFORM" \
  -t "commerce-checkout-backend:$IMAGE_TAG" \
  "$ROOT_DIR/backend"
docker build --platform "$DOCKER_PLATFORM" \
  --target build \
  -t "commerce-checkout-backend-tools:$IMAGE_TAG" \
  "$ROOT_DIR/backend"

docker save \
  "commerce-checkout-backend:$IMAGE_TAG" \
  "commerce-checkout-backend-tools:$IMAGE_TAG" | gzip > "$IMAGE_ARCHIVE"

ssh_cmd "mkdir -p '$REMOTE_DIR/deploy' '$REMOTE_DIR/backend' '$REMOTE_DIR/infra/ec2'"
rsync -az -e "$RSYNC_SSH" "$ROOT_DIR/docker-compose.prod.yml" "$EC2_USER@$EC2_HOST:$REMOTE_DIR/docker-compose.prod.yml"
rsync -az -e "$RSYNC_SSH" "$ROOT_DIR/infra/ec2/Caddyfile" "$EC2_USER@$EC2_HOST:$REMOTE_DIR/infra/ec2/Caddyfile"
rsync -az -e "$RSYNC_SSH" "$IMAGE_ARCHIVE" "$EC2_USER@$EC2_HOST:$REMOTE_DIR/deploy/backend-images.tar.gz"

ssh_cmd "cd '$REMOTE_DIR' && test -f .env && test -f backend/.env && gunzip -c deploy/backend-images.tar.gz | docker load && export BACKEND_IMAGE_TAG='$IMAGE_TAG' && docker compose -f docker-compose.prod.yml up -d postgres && docker compose -f docker-compose.prod.yml run --rm backend-tools npm run migration:run && docker compose -f docker-compose.prod.yml up -d backend caddy && docker compose -f docker-compose.prod.yml ps && rm -f deploy/backend-images.tar.gz"

if [[ "${RUN_SEED:-false}" == "true" ]]; then
  ssh_cmd "cd '$REMOTE_DIR' && export BACKEND_IMAGE_TAG='$IMAGE_TAG' && docker compose -f docker-compose.prod.yml run --rm backend-tools npm run seed"
fi

echo "Backend desplegado con imagen $IMAGE_TAG. El volumen commerce_checkout_postgres_data se conserva."
