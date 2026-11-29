Status: resolved

# 04 Rooms: REST and WebSocket lobby

Blocked by: 01

`Room` and `RoomRegistry`: create/join by code, token auth, host promotion, capacity limits, join timeout for players who never connect, empty rooms deleted. REST endpoints validated against `openapi.yaml` by a contract test; WebSocket lobby messages.

## Answer

Done: `apps/server/src/room.ts`, `registry.ts`, `app.ts`, `ws.ts`, `contract.test.ts`.
