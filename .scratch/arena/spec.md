# Arena shooter: browser game for one or more players

## Problem

Build a browser game that one or more players can play, running in a Docker container, developed test-first, API first, following SOLID and KISS.

## Decisions

- 2D top-down arena. WASD/arrows to move, mouse to aim, click to shoot. Last player alive wins the round; no power-ups. Obstacles were added later (ticket 11).
- Online multiplayer (2–4 players per room), server-authoritative, 20 ticks/s, clients interpolate snapshots, no prediction ([ADR 0001](../../docs/adr/0001-server-authoritative.md), [0002](../../docs/adr/0002-no-client-side-prediction.md)).
- Single-player is a room with bots (the engine's AI is just another input source).
- Name only (no accounts); create a room or join by 4-character code; host starts the round; disconnected players are eliminated, no reconnect; the oldest remaining human becomes host.
- In-memory state only ([ADR 0003](../../docs/adr/0003-in-memory-state.md)).
- TypeScript everywhere, npm workspaces: `shared`, `engine`, `server`, `client`. Fastify + ws, Vite + Canvas 2D, Vitest, Playwright.
- API first: OpenAPI for REST, Zod for WebSocket, AsyncAPI generated ([ADR 0004](../../docs/adr/0004-api-first-contract.md)).
- Validate every inbound message, rate-limit per connection, cap rooms and players, no auth or HTTPS (local/LAN use).
- Env-var configuration validated at startup; one port; `/health` and Docker `HEALTHCHECK`.
- One multi-stage Dockerfile (tests run in the build stage) plus `compose.yaml`; desktop browsers only.

## Slices

See [issues](issues/).
