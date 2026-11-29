Status: resolved

# 09 Scoreboard and funny bot names

Blocked by: 08

After a round ends, show a scoreboard: winner on top, then all players with shots fired and shots hit (and accuracy). Bots get funny names.

- Engine: `shotsFired` / `shotsHit` per player, `ranking()`.
- Contract: new `roundOver` WebSocket message (Zod schema, `asyncapi.json` regenerated).
- Server: `Room` broadcasts `roundOver` once when the round finishes; bot names from `bot-names.ts` (unique per room, random injected for tests). `ROUND_RESET_SECONDS` stays at its default of 3.
- Client: scoreboard overlay (`scoreboard.ts` formats rows) that stays until the player clicks "Close", also across the return to the lobby.
- e2e: scoreboard order and bot names.

## Answer

Done.
