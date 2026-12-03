FROM oven/bun:1.4.5-debian AS bun
FROM node:26.13.1-bookworm-slim AS runtime
WORKDIR /app

FROM runtime AS builder
COPY --from=bun /usr/local/bin/bun /usr/local/bin/bun

FROM builder AS api-build
COPY apps/api/package.json apps/api/bun.lock ./
RUN bun install --frozen-lockfile
COPY apps/api/tsconfig.json ./
COPY apps/api/src ./src
RUN bun run build

FROM builder AS api-dependencies
COPY apps/api/package.json apps/api/bun.lock ./
RUN bun install --frozen-lockfile --production

FROM runtime AS api
ENV NODE_ENV=production
COPY --from=api-dependencies /app/node_modules ./node_modules
COPY --from=api-build /app/dist ./dist
COPY apps/api/scripts ./scripts
COPY apps/api/src/database/migrations ./src/database/migrations
USER node
CMD ["node", "dist/main.js"]

FROM builder AS web-build
ENV NEXT_TELEMETRY_DISABLED=1
COPY apps/web/package.json apps/web/bun.lock ./
RUN bun install --frozen-lockfile
COPY apps/web/src ./src
RUN bun run build

FROM runtime AS web
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
COPY --from=web-build --chown=node:node /app/package.json ./package.json
COPY --from=web-build --chown=node:node /app/node_modules ./node_modules
COPY --from=web-build --chown=node:node /app/.next ./.next
USER node
CMD ["node", "node_modules/next/dist/bin/next", "start", "--hostname", "0.0.0.0", "--port", "3000"]
