import type { RoundOverMessage } from '@arena/shared';

export interface ScoreboardRow {
  place: number;
  name: string;
  shotsFired: number;
  shotsHit: number;
  accuracy: string;
  isWinner: boolean;
  isMe: boolean;
}

/** Turns the server's ordered scores into display rows. */
export function scoreboardRows(
  scores: RoundOverMessage['scores'],
  winnerId: string | null,
  meId: string,
): ScoreboardRow[] {
  return scores.map((score, index) => ({
    place: index + 1,
    name: score.name,
    shotsFired: score.shotsFired,
    shotsHit: score.shotsHit,
    accuracy:
      score.shotsFired === 0 ? '–' : `${Math.round((100 * score.shotsHit) / score.shotsFired)}%`,
    isWinner: score.id === winnerId,
    isMe: score.id === meId,
  }));
}
