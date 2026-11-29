Status: resolved

# 01 Skeleton, Docker, /health and contract

Blocked by: none

npm workspaces monorepo, strict TypeScript, ESLint, Prettier, Vitest. Multi-stage `Dockerfile` (verify + build in the build stage, non-root runtime, `HEALTHCHECK`), `compose.yaml`, CI workflow. `GET /health`. Contract first: `openapi.yaml`, Zod schemas, generated `asyncapi.json`. Env config validated at startup.

## Answer

Done: `packages/shared`, `apps/server/src/config.ts`, `Dockerfile`, `compose.yaml`, `.github/workflows/ci.yml`.
