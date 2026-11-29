Status: resolved

# 07 Bots

Blocked by: 05

Deterministic bot AI in the engine (`botInput`): chase, keep distance, strafe, shoot with a small aim wobble. Host chooses to fill free slots with bots; this is how single-player works.

## Answer

Done: `packages/engine/src/bot.ts`, wired in `Room.tick`.
