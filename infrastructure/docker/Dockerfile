# HIGH TIMES TRADINGS — production image
# Build from the repository root:
#   docker build -f infrastructure/docker/Dockerfile -t htt-web:2.0.0 .

FROM node:22-bookworm-slim AS deps
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY package.json package-lock.json ./
COPY apps/web/package.json apps/web/package.json
COPY packages/engine/package.json packages/engine/package.json
COPY packages/analytics/package.json packages/analytics/package.json
COPY packages/import/package.json packages/import/package.json
COPY packages/db/package.json packages/db/package.json
COPY packages/validation/package.json packages/validation/package.json
RUN npm ci --include=dev

FROM node:22-bookworm-slim AS builder
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

FROM node:22-bookworm-slim AS runner
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3100 \
    HOSTNAME=0.0.0.0
RUN groupadd --system --gid 1001 nodejs \
 && useradd --system --uid 1001 --gid nodejs htt \
 && mkdir -p /app/.data/uploads && chown -R htt:nodejs /app/.data

# Standalone output keeps only the runtime dependencies.
COPY --from=builder --chown=htt:nodejs /app/.next/standalone ./
COPY --from=builder --chown=htt:nodejs /app/.next/static ./apps/web/.next/static
COPY --from=builder --chown=htt:nodejs /app/apps/web/public ./apps/web/public

USER htt
EXPOSE 3100
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3100/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "apps/web/server.js"]
