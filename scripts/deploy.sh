#!/bin/bash
# Deploy Haven Store to Cloudflare Pages
# Usage: CLOUDFLARE_API_TOKEN="..." ./scripts/deploy.sh

set -euo pipefail

ACCOUNT_ID="df678adeedbfe6e9210f4c755792d57c"
PROJECT_NAME="haven-store"
API_TOKEN="${CLOUDFLARE_API_TOKEN:?CLOUDFLARE_API_TOKEN is required}"

echo "=== Step 1: Prisma generate ==="
npx prisma generate

echo "=== Step 2: Next.js build ==="
npx next build

echo "=== Step 3: OpenNext/Cloudflare Pages adapter ==="
npx @opennextjs/cloudflare 2>/dev/null || npx @cloudflare/next-on-pages --skip-build --outdir .vercel/output

echo "=== Step 4: Deploy to Cloudflare Pages ==="
CLOUDFLARE_API_TOKEN="$API_TOKEN" npx wrangler pages deploy .vercel/output \
  --project-name "$PROJECT_NAME" \
  --branch main \
  --commit-dirty=true

echo "=== Deploy complete ==="
echo "Project: https://$PROJECT_NAME.pages.dev"
