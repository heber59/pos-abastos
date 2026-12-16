FROM oven/bun:1.4.5-debian AS bun
FROM node:26.15.0-bookworm-slim AS runtime
WORKDIR /app

FROM runtime AS builder
COPY --from=bun /usr/local/bin/bun /usr/local/bin/bun

FROM builder AS api-build
COPY apps/api/package.json apps/api/bun.lock ./
RUN bun install --frozen-lockfile --ignore-scripts
COPY apps/api/tsconfig.json ./
COPY apps/api/src ./src
RUN bun run build

FROM builder AS api-dependencies
COPY apps/api/package.json apps/api/bun.lock ./
RUN bun install --frozen-lockfile --production --ignore-scripts

FROM runtime AS api
ENV NODE_ENV=production
COPY --from=api-dependencies /app/package.json ./package.json
COPY --from=api-dependencies /app/node_modules ./node_modules
COPY --from=api-build /app/dist ./dist
COPY apps/api/scripts ./scripts
COPY apps/api/src/database/migrations ./src/database/migrations
USER node
CMD ["node", "dist/main.js"]

FROM builder AS web-build
ENV NEXT_TELEMETRY_DISABLED=1
COPY apps/web/package.json apps/web/bun.lock ./
RUN bun install --frozen-lockfile --ignore-scripts
COPY apps/web/next.config.mjs ./
COPY apps/web/public ./public
COPY apps/web/src ./src
RUN bun run build

FROM runtime AS web
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV HOSTNAME=0.0.0.0
ENV PORT=3000
COPY --from=web-build --chown=node:node /app/.next/standalone ./
COPY --from=web-build --chown=node:node /app/public ./public
COPY --from=web-build --chown=node:node /app/.next/static ./.next/static
USER node
CMD ["node", "server.js"]
