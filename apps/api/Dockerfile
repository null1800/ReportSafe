# -------------------------------------------------------------------
# Base Image: Debian Bookworm slim has prebuilt wheels for sharp/argon2
# -------------------------------------------------------------------
FROM node:22-bookworm-slim AS base
WORKDIR /app

# Install native dependencies required for node packages
RUN apt-get update && apt-get install -y --no-install-recommends \
    curl \
    python3 \
    make \
    g++ \
    && rm -rf /var/lib/apt/lists/*

COPY package.json package-lock.json ./

# -------------------------------------------------------------------
# Development Stage: contains full node_modules and tsx runner
# -------------------------------------------------------------------
FROM base AS dev
RUN npm ci
COPY . .
EXPOSE 3000
CMD ["npm", "run", "dev"]

# -------------------------------------------------------------------
# Builder Stage: compile TypeScript
# -------------------------------------------------------------------
FROM dev AS builder
RUN npm run build

# -------------------------------------------------------------------
# Production Runner
# -------------------------------------------------------------------
FROM node:22-bookworm-slim AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV HOST=0.0.0.0
ENV PORT=3000

COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/package-lock.json ./package-lock.json
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/drizzle.config.ts ./drizzle.config.ts
COPY --from=builder /app/src ./src
COPY --from=builder /app/src/db/migrations ./dist/db/migrations

# Ensure evidence uploads directory exists
RUN mkdir -p /app/uploads

EXPOSE 3000

CMD ["node", "dist/server.js"]
