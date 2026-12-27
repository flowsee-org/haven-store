# Haven release readiness

## Source integrity

The repository was verified on `main` at `ff9652d`, with a clean working tree and no newer commit on `origin/main`. The `DATABASE_URL` registered in FreeMilk has no value entered; Cloudflare Worker secrets were not inspectable from this project. Release-preparation changes made after that check are local and must be reviewed, committed, and pushed before a production deployment. No production deployment has been run.

## Release target in this repository

The current deployment configuration targets Cloudflare Workers through OpenNext (`wrangler.jsonc` and `scripts/deploy.sh`). The deploy script validates the Prisma schema, applies pending production migrations, then builds and deploys the Worker. Do not run it until the database connection and required production secrets below are confirmed; migrations change the production database.

## Production blockers to clear

- **Database runtime compatibility:** `src/lib/prisma.ts` constructs the standard Prisma client without a Cloudflare-compatible driver adapter. Confirm and test a supported Cloudflare Workers database connection before release. The registered `DATABASE_URL` value is currently not entered, and the connection style shown in `.env.example` must match the runtime and migration tooling.
- **SMS delivery:** the app currently implements Twilio only. The Kavenegar, SMS.ir, and Faraz variables in `.env.example` are not wired to a provider. Confirm a provider that can deliver to the store's Iranian customers and implement/configure it before enabling production OTP sign-in.
- **Worker secrets:** configure `DATABASE_URL`, a unique 32+ character `JWT_ACCESS_SECRET` (or `SESSION_SECRET`), a unique 32+ character `OTP_HASH_SECRET`, `ADMIN_USERNAME`, `ADMIN_PASSWORD_HASH`, and the configured SMS provider credentials in Cloudflare. Never commit these values. Production OTP now fails closed if its database, signing/hash secrets, or Twilio settings are absent; `/api/health` reports `503 not_ready` until the production checks pass.
- **Scope decision:** four roadmap features remain unfinished: returns/exchanges, printable invoices, category management, and save-for-later. Decide whether they are excluded from this release or must be completed first.

## Deployment sequence after blockers are cleared

1. Back up the production database and verify its connection string.
2. Confirm `main` contains the reviewed release commit and is synced with `origin/main`.
3. Configure the Cloudflare Worker secrets and non-secret site URL variables.
4. Provide the production database URL to the deploy environment and run `scripts/deploy.sh`. It applies migrations before deploying; do not run it against an unverified database.
5. Smoke-test `/api/health`, customer OTP sign-in, admin sign-in, catalog, checkout/payment callbacks, account persistence, order tracking, stock alerts, notifications, and CSV export.

The FreeMilk Dockerfile preview build succeeded after these changes, but no CI checks were reported for `ff9652d`; the Cloudflare/OpenNext build and production-target smoke tests remain unverified.
