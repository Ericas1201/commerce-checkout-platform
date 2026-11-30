#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
: "${S3_BUCKET:?Define S3_BUCKET}"
: "${CLOUDFRONT_DISTRIBUTION_ID:?Define CLOUDFRONT_DISTRIBUTION_ID}"
: "${VITE_API_BASE_URL:?Define VITE_API_BASE_URL=https://api.example.com/api}"

if [[ "$VITE_API_BASE_URL" != https://* ]]; then
  echo "VITE_API_BASE_URL debe usar HTTPS" >&2
  exit 1
fi

AWS_ARGS=()
if [[ -n "${AWS_PROFILE:-}" ]]; then
  AWS_ARGS+=(--profile "$AWS_PROFILE")
fi

npm --prefix "$ROOT_DIR/frontend" ci
VITE_API_BASE_URL="${VITE_API_BASE_URL%/}" npm --prefix "$ROOT_DIR/frontend" run build

if grep -R "http://localhost:3000" "$ROOT_DIR/frontend/dist" >/dev/null; then
  echo "El build contiene la URL local del API" >&2
  exit 1
fi

aws "${AWS_ARGS[@]}" s3 sync "$ROOT_DIR/frontend/dist" "s3://$S3_BUCKET" \
  --delete \
  --exclude "index.html" \
  --cache-control "public,max-age=31536000,immutable"

aws "${AWS_ARGS[@]}" s3 cp "$ROOT_DIR/frontend/dist/index.html" "s3://$S3_BUCKET/index.html" \
  --cache-control "no-cache,no-store,must-revalidate" \
  --content-type "text/html"

aws "${AWS_ARGS[@]}" cloudfront create-invalidation \
  --distribution-id "$CLOUDFRONT_DISTRIBUTION_ID" \
  --paths "/*"

echo "Frontend publicado en s3://$S3_BUCKET e invalidación de CloudFront creada."
