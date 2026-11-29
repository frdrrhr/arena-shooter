Status: resolved

# 05 Game loop and snapshots over WebSocket

Blocked by: 03, 04

20 ticks/s loop, start by the host, input handling, snapshot broadcast, disconnect eliminates the player, round reset back to the lobby. Inbound messages validated and rate-limited; malformed ones dropped.

## Answer

Done: `game-loop.ts`, `rate-limiter.ts`, `room.ts`, `integration.test.ts` (real WebSocket clients).
