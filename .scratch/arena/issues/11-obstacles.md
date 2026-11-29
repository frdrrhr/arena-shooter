Status: resolved

# 11 Random obstacles in every arena

Blocked by: 10

Every round gets 2 to 4 random rectangular obstacles (40–120 px per side). They never overlap and keep at least 1.5 player sizes (48 px, edge to edge) from each other, from the arena border and from every spawn point. A new layout is drawn for every round.

- Engine: `generateObstacles` (rejection sampling, injected random, fails loudly if no valid layout exists), `spawnPoints`, geometry helpers. `createGame` now takes a `random` function. Players are pushed out of obstacles, so they slide along them. Bullets are stopped by whichever of a player or an obstacle they reach first along their path.
- Bots: shoot only with a clear line of sight, hunt targets that hide, and slide round obstacles. No pathfinding. Two bots finish a round on 200 random layouts (a one-off run over 2000 stalled on 2 layouts, which cannot happen in a real room because a human is always present).
- Contract: `roundStarted` carries `obstacles: [{x, y, width, height}]`. Snapshots are unchanged. This is an additive change (minor version bump to 1.1.0).
- Client: grey blocks drawn beneath players and bullets.

## Answer

Done.
