# Glossary

Terms used in code, tests, tickets and docs.

**Arena**: the fixed 800×600 play field. Players, bullets and obstacles live inside it.

**Obstacle**: an axis-aligned rectangle (40–120 px per side) inside the arena. Every round has 2 to 4 of them, with a random size and position, drawn fresh each round and identical for all players. They never overlap, and each keeps at least 1.5 player sizes (48 px, edge to edge) from every other obstacle, from the arena border and from every spawn point. Obstacles block players, who slide along them, and absorb bullets without taking damage.

**Room**: a lobby plus its rounds, identified by a 4-character **room code**. Holds up to `MAX_PLAYERS_PER_ROOM` players. Exists only in memory and is deleted when the last human leaves.

**Player**: a participant in a room, either a human or a **Bot**. Humans identify themselves with a secret **token**, issued by the REST API and never listed publicly.

**Host**: the human who controls a room (starts rounds). The creator at first; the oldest remaining human if the host leaves.

**Bot**: a server-side player driven by the engine's AI instead of a connection. Bots are only added when the host starts a round with "fill with bots", and are removed when the room returns to the lobby. Each bot gets a unique funny name (e.g. "Sir Shootsalot"). Single-player is a room with one human and bots.

**Round**: one fight, from start until at most one player is alive. The last player alive wins; if the last players die in the same tick it is a draw (`winnerId` is `null`).

**Shots fired / shots hit**: per-player counters kept by the engine. A shot is _fired_ when a bullet is spawned and _hit_ when that bullet damages another player. Accuracy is hits divided by shots fired.

**Scoreboard**: the ranking of all players of a round (including bots and players who left), sent once when the round ends. It is shown as an overlay that stays, even after the room returns to the lobby, until the player clicks "Close" (or the next round starts). The winner is first, then players are ordered by shots hit (most first), then by shots fired (fewest first). In a draw nobody gets the winner spot.

**Lobby**: the phase of a room between rounds, in which players can join and the host can start a round. After a round finishes, the room shows the result for `ROUND_RESET_SECONDS`, then returns to the lobby.

**Tick**: one fixed step (1/`TICK_RATE` s, default 50 ms) of the server-side simulation.

**Input**: a player's controls (movement keys, aim angle, shoot). Clients send inputs; the server decides what happens. The last received input is applied every tick.

**Snapshot**: the state of the arena after a tick, broadcast to all players in a room. Clients render snapshots in the past (interpolation) so motion looks smooth.

**Engine**: the pure, deterministic game rules (`packages/engine`). No I/O and no clocks; time arrives as `dt`.

**Contract**: the API as documented in `packages/shared/openapi.yaml` (REST) and the Zod message schemas / `asyncapi.json` (WebSocket). It is written before the implementation, and tests are driven from it.
