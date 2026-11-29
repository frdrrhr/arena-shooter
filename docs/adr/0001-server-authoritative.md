# Server-authoritative game state

Status: accepted

Clients only send **inputs**; the server runs the simulation (the engine) and broadcasts **snapshots**. Clients never report positions or hits.

Why: a single source of truth makes cheating hard, keeps the client a thin renderer, and means all game rules live in one pure, unit-tested package.

Consequence: the client sees the world with network delay. See [0002](0002-no-client-side-prediction.md).
