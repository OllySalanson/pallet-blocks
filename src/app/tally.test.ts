import { describe, expect, it } from 'vitest';
import { B_TYPE } from '../core/rules';
import { tallyAt } from './tally';

/** Level 1: 80, 200, 600 and 2400. */
const game = {
  rules: B_TYPE,
  level: 1,
  clears: [2, 1, 3, 3],
  dropPoints: 57,
  score: 2 * 80 + 200 + 3 * 600 + 3 * 2400 + 57,
};

describe('the count at the end of a game that was won', () => {
  it('goes through singles, doubles, triples, fours and drops, one kind at a time', () => {
    const seen: string[] = [];
    let last = 0;
    for (let ms = 0; ms < 10_000; ms += 10) {
      const { rows, total, ticks } = tallyAt(game, ms);
      if (rows.length > seen.length) {
        seen.push(rows.at(-1)!.label);
        // The line before has been counted to its end.
        const before = rows.at(-2);
        if (before && before.count !== null) {
          expect(before.count).toBe(game.clears[rows.length - 2]);
        }
      }
      expect(total).toBeGreaterThanOrEqual(last);
      expect(ticks).toBeLessThanOrEqual(2 + 1 + 3 + 3 + 24);
      last = total;
    }
    expect(seen).toEqual(['SINGLE', 'DOUBLE', 'TRIPLE', 'QUAD', 'DROPS']);
  });

  it('pays each what it paid on that level, and ends on the score', () => {
    const { rows, total, done } = tallyAt(game, Infinity);
    expect(done).toBe(true);
    expect(rows.map(({ each, points }) => [each, points])).toEqual([
      [80, 160],
      [200, 200],
      [600, 1800],
      [2400, 7200],
      [null, 57],
    ]);
    expect(total).toBe(game.score);
    expect(rows.reduce((sum, { points }) => sum + points, 0)).toBe(game.score);
  });

  it('has nothing up as it starts, and is over in a few seconds', () => {
    expect(tallyAt(game, 0)).toMatchObject({ rows: [], total: 0, ticks: 0, done: false });
    expect(tallyAt(game, 5500).done).toBe(true);
    // Twenty-five singles are the longest there is.
    expect(tallyAt({ ...game, clears: [25, 0, 0, 0] }, 7500).done).toBe(true);
  });

  it('counts nothing where there is nothing to count', () => {
    const none = tallyAt({ ...game, clears: [0, 0, 0, 0], dropPoints: 0, score: 0 }, Infinity);
    expect(none).toMatchObject({ total: 0, ticks: 0, done: true });
    expect(none.rows).toHaveLength(5);
  });
});
