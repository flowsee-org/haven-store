# syntax=docker/dockerfile:1
# ---- deps: install only what package.json needs (no Cloudflare deploy toolchain) ----
FROM node:22-slim AS deps
WORKDIR /app
# openssl lets Prisma detect the correct query engine for Debian bookworm
RUN apt-get update \
    && apt-get install -y --no-install-recommends openssl ca-certificates \
    && rm -rf /var/lib/apt/lists/*
ENV NEXT_TELEMETRY_DISABLED=1 \
    CHECKPOINT_DISABLE=1 \
    PRISMA_HIDE_UPDATE_MESSAGE=1
COPY package.json package-lock.json .npmrc ./
COPY prisma ./prisma
RUN npm install --no-audit --no-fund

# ---- builder: compile the app to a self-contained standalone server ----
# Inherits openssl from deps, so `prisma generate` detects the correct engine.
FROM deps AS builder
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1 \
    CHECKPOINT_DISABLE=1 \
    NEXT_OUTPUT_STANDALONE=1
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

# ---- runner: small final image (standalone server + static assets) ----
FROM node:22-slim AS runner
WORKDIR /app
# openssl: the Prisma query engine selected at build time needs it at runtime
RUN apt-get update \
    && apt-get install -y --no-install-recommends openssl ca-certificates \
    && rm -rf /var/lib/apt/lists/*
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
COPY --from=builder /app/public ./public
# Prisma's query engine is not always captured by output tracing
COPY --from=builder /app/node_modules/.prisma ./node_modules/.prisma
EXPOSE 8080
CMD ["sh", "-c", "HOSTNAME=0.0.0.0 PORT=${PORT:-8080} exec node server.js"]
