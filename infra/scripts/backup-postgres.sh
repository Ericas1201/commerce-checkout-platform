#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
: "${EC2_HOST:?Define EC2_HOST}"
EC2_USER="${EC2_USER:-ubuntu}"
REMOTE_DIR="${REMOTE_DIR:-/opt/commerce-checkout-platform}"

SSH_ARGS=(-o BatchMode=yes -o ConnectTimeout=10)
if [[ -n "${SSH_KEY:-}" ]]; then
  SSH_ARGS+=(-i "$SSH_KEY")
fi

BACKUP_DIR="$ROOT_DIR/backups"
mkdir -p "$BACKUP_DIR"
BACKUP_FILE="$BACKUP_DIR/checkout-$(date +%Y%m%d%H%M%S).sql.gz"

ssh "${SSH_ARGS[@]}" "$EC2_USER@$EC2_HOST" \
  "cd '$REMOTE_DIR' && docker compose -f docker-compose.prod.yml exec -T postgres sh -c 'pg_dump -U \"\$POSTGRES_USER\" -d \"\$POSTGRES_DB\"'" | gzip > "$BACKUP_FILE"

if [[ -n "${S3_BACKUP_BUCKET:-}" ]]; then
  AWS_ARGS=()
  if [[ -n "${AWS_PROFILE:-}" ]]; then
    AWS_ARGS+=(--profile "$AWS_PROFILE")
  fi
  aws "${AWS_ARGS[@]}" s3 cp "$BACKUP_FILE" "s3://$S3_BACKUP_BUCKET/postgres/$(basename "$BACKUP_FILE")"
fi

echo "Backup creado: $BACKUP_FILE"
