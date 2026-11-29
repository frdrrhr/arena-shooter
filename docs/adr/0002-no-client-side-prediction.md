# No client-side prediction in v1

Status: accepted

The client renders snapshots about 100 ms in the past, interpolating between the two surrounding snapshots. It does not predict its own movement or reconcile with the server.

Why: prediction and reconciliation add a lot of complexity (KISS). The game targets LAN and local use, where latency is low.

Revisit if movement feels laggy on real networks; the engine is pure and deterministic, so the client could later run it for the local player.
