# syntax=docker/dockerfile:1

FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
COPY packages/shared/package.json packages/shared/
COPY packages/engine/package.json packages/engine/
COPY apps/server/package.json apps/server/
COPY apps/client/package.json apps/client/
RUN --mount=type=cache,target=/root/.npm npm ci

# Format, lint, typecheck and run every test before anything is built: a red test fails the image build.
FROM deps AS build
COPY . .
RUN npm run verify && npm run build

FROM node:22-alpine AS runtime
ARG VERSION=dev
LABEL org.opencontainers.image.title="Arena shooter" \
      org.opencontainers.image.version="${VERSION}"
ENV NODE_ENV=production \
    PORT=3000 \
    CLIENT_DIST=/app/client
WORKDIR /app
COPY --from=build /app/apps/server/dist/server.mjs ./server.mjs
COPY --from=build /app/apps/client/dist ./client
USER node
EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -qO- "http://127.0.0.1:${PORT}/health" || exit 1
CMD ["node", "server.mjs"]
