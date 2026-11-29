import { describe, expect, it } from 'vitest';
import { scoreboardRows } from './scoreboard.js';

const score = (id: string, name: string, shotsFired: number, shotsHit: number) => ({
  id,
  name,
  shotsFired,
  shotsHit,
});

describe('scoreboardRows', () => {
  const scores = [
    score('a', 'Ada', 10, 4),
    score('b', 'Sir Shootsalot', 0, 0),
    score('c', 'Eve', 3, 3),
  ];

  it('keeps the server order and numbers the places', () => {
    expect(scoreboardRows(scores, 'a', 'a').map((r) => [r.place, r.name])).toEqual([
      [1, 'Ada'],
      [2, 'Sir Shootsalot'],
      [3, 'Eve'],
    ]);
  });

  it('shows accuracy as a percentage, or a dash when nothing was fired', () => {
    expect(scoreboardRows(scores, 'a', 'a').map((r) => r.accuracy)).toEqual(['40%', '–', '100%']);
  });

  it('flags the winner and the current player', () => {
    const rows = scoreboardRows(scores, 'a', 'c');
    expect(rows.map((r) => r.isWinner)).toEqual([true, false, false]);
    expect(rows.map((r) => r.isMe)).toEqual([false, false, true]);
  });

  it('marks nobody as winner in a draw', () => {
    expect(scoreboardRows(scores, null, 'a').some((r) => r.isWinner)).toBe(false);
  });
});
