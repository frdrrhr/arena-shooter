# Arena shooter

A browser game for 1–4 players: a top-down 2D arena where you move, aim with the mouse and shoot. The last player alive wins the round. Play online with friends in a room, or alone against bots.

## Run it

Everything runs in Docker; no local Node.js needed.

```sh
docker compose up --build        # http://localhost:3000
```

The image build runs formatting, lint, typecheck and the whole test suite, so a red test fails the build.

Open the page, enter a name, **Create room** and share the 4-letter code. Others enter the code and **Join room**. The host starts the round; **Start with bots** fills free slots with bots (and is how you play alone). Bots get funny names. When a round ends, a scoreboard shows the winner on top, then everyone's shots fired, shots hit and accuracy. It stays on screen until you click **Close**.

Controls: **WASD / arrows** to move, **mouse** to aim, **click** to shoot. Every round the arena has 2–4 random obstacles: they block movement and bullets, so use them as cover.

## Test it

```sh
docker compose --profile e2e run --build --rm e2e   # Playwright smoke tests against the running container
```

With Node.js 22 installed locally:

```sh
npm ci
npm run verify       # prettier, eslint, tsc, vitest
npm run test:watch   # TDD loop
npm run dev:server   # game server on :3000
npm run dev:client   # Vite dev server, proxies /api and /ws to :3000
```

## Versioning

The root `package.json` version is the single source of truth ([ADR 0005](docs/adr/0005-versioning.md)), following semantic versioning with the API contract as the public API.

```sh
npm version minor    # bumps package.json, syncs openapi.yaml + asyncapi.json, commits and tags v1.1.0
git push --follow-tags
```

Pushing the `vX.Y.Z` tag makes CI publish the image as `ghcr.io/<owner>/<repo>:X.Y.Z` and `:latest`. A test fails if the API documents drift from the root version.

## Configuration

Environment variables, validated at startup (the server refuses to start on invalid values):

| Variable                  | Default   | Meaning                                  |
| ------------------------- | --------- | ---------------------------------------- |
| `PORT`                    | `3000`    | HTTP and WebSocket port                  |
| `HOST`                    | `0.0.0.0` | Bind address                             |
| `TICK_RATE`               | `20`      | Simulation ticks per second              |
| `MAX_ROOMS`               | `100`     | Maximum concurrent rooms                 |
| `MAX_PLAYERS_PER_ROOM`    | `4`       | Players per room (2–8)                   |
| `MAX_MESSAGES_PER_SECOND` | `120`     | Per-connection inbound message limit     |
| `ROUND_RESET_SECONDS`     | `3`       | How long a result shows before the lobby |
| `CLIENT_DIST`             | unset     | Directory of the built client to serve   |

## Architecture

API first: the contract comes before the code.

| Path                                 | Role                                                                            |
| ------------------------------------ | ------------------------------------------------------------------------------- |
| [`packages/shared`](packages/shared) | Contract: `openapi.yaml` (REST), Zod message schemas, generated `asyncapi.json` |
| [`packages/engine`](packages/engine) | Pure, deterministic game rules and bot AI. No I/O                               |
| [`apps/server`](apps/server)         | Fastify + `ws`: rooms, lobby, game loop, REST and WebSocket transport           |
| [`apps/client`](apps/client)         | Vite + Canvas 2D: thin renderer with snapshot interpolation                     |
| [`e2e`](e2e)                         | Playwright smoke tests                                                          |

Dependencies point inwards: the engine knows nothing about networking, and `Room` talks to players through a small `Connection` port, so rooms are tested without sockets.

- REST: `GET /health`, `POST /api/rooms`, `GET /api/rooms/{code}`, `POST /api/rooms/{code}/join`. Joining returns a secret `token`.
- WebSocket: `/ws?room=<code>&token=<token>`. Messages are documented in [`asyncapi.json`](packages/shared/asyncapi.json); regenerate with `npm run gen:asyncapi`.

See [GLOSSARY.md](GLOSSARY.md) for terms and [docs/adr](docs/adr) for design decisions.

Out of scope for v1: accounts, persistence, reconnecting, touch/gamepad controls, HTTPS and authentication beyond the room token (it is meant for local/LAN use).

Assisted by GitHub Copilot (Claude Sonnent 5.5)
