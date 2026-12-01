# Copyright (c) 2026 Rally. All rights reserved.
# AI contribution: 50% or more AI-generated

# Staging images. Build from the repository root; see docs/architecture/staging.md.
FROM node:22-bookworm-slim AS web-build
WORKDIR /app
RUN chown node:node /app
USER node
COPY --chown=node:node apps/app/package.json apps/app/package-lock.json ./
RUN npm ci
COPY --chown=node:node apps/app/app.json apps/app/metro.config.js apps/app/tsconfig.json ./
COPY --chown=node:node apps/app/src ./src
COPY --chown=node:node apps/app/assets ./assets
COPY --chown=node:node apps/shared /shared
# These values are public and embedded in the browser bundle. Never pass secrets here.
ARG EXPO_PUBLIC_API_URL
ARG EXPO_PUBLIC_FIREBASE_API_KEY
ARG EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN
ARG EXPO_PUBLIC_FIREBASE_PROJECT_ID
ARG EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET
ARG EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID
ARG EXPO_PUBLIC_FIREBASE_APP_ID
ENV NODE_ENV=production CI=1 EXPO_NO_DOTENV=1
RUN node -e "for (const key of ['EXPO_PUBLIC_API_URL', 'EXPO_PUBLIC_FIREBASE_API_KEY', 'EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN', 'EXPO_PUBLIC_FIREBASE_PROJECT_ID', 'EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET', 'EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID', 'EXPO_PUBLIC_FIREBASE_APP_ID']) { if (!process.env[key]) throw new Error('Missing build argument: ' + key); }" \
    && npm run build:web

FROM nginx:stable-alpine AS web
COPY docker/staging/nginx.conf /etc/nginx/nginx.conf
COPY --from=web-build --chown=nginx:nginx /app/dist /usr/share/nginx/html
USER nginx
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD wget -q -O /dev/null http://127.0.0.1:8080/health || exit 1
ENTRYPOINT ["nginx"]
CMD ["-g", "daemon off;"]

FROM node:22-bookworm-slim AS base
RUN apt-get update \
    && apt-get install -y --no-install-recommends openssl \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /app
RUN chown node:node /app
USER node

FROM base AS dependencies
COPY --chown=node:node apps/api/package.json apps/api/package-lock.json apps/api/prisma.config.ts ./
COPY --chown=node:node apps/api/prisma ./prisma
# postinstall generates the Prisma client without connecting to a database.
RUN npm ci

# Run once as a release job before starting the new API containers.
FROM dependencies AS migrations
ENV NODE_ENV=production
CMD ["npm", "run", "db:deploy"]

FROM dependencies AS production-dependencies
RUN npm prune --omit=dev --ignore-scripts

# Default target: no development server or migration CLI in the running API.
FROM base AS runtime
ENV NODE_ENV=production PORT=3000
COPY --from=production-dependencies --chown=node:node /app/node_modules ./node_modules
COPY --chown=node:node apps/api/package.json ./package.json
COPY --chown=node:node apps/api/src ./src
COPY --from=dependencies --chown=node:node /app/src/generated ./src/generated
COPY --chown=node:node apps/shared /shared
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
    CMD node -e "fetch('http://127.0.0.1:' + process.env.PORT + '/health', { signal: AbortSignal.timeout(4000) }).then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"
CMD ["node", "src/server.ts"]
