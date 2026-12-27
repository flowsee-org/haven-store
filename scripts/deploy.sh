#!/usr/bin/env bash
# Deploy Haven Store to Cloudflare Workers with OpenNext.
# Requires CLOUDFLARE_API_TOKEN and the production DATABASE_URL in the shell.

set -euo pipefail

: "${CLOUDFLARE_API_TOKEN:?CLOUDFLARE_API_TOKEN is required}"
: "${DATABASE_URL:?DATABASE_URL is required to apply production migrations}"

printf '%s\n' '=== Validate Prisma schema ==='
npm run prisma:validate

printf '%s\n' '=== Apply pending production migrations ==='
npm run prisma:migrate:deploy

printf '%s\n' '=== Build and deploy Cloudflare Worker ==='
npm run deploy:cloudflare
