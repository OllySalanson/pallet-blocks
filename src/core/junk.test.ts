import { describe, expect, it } from 'vitest';
import { BOARD_WIDTH } from './board';
import { junkBoard } from './junk';
import { seededRandom } from './random';

describe('rows of junk', () => {
  it('stand at the bottom of the well, as many as asked for', () => {
    for (const rows of [0, 2, 10]) {
      expect(junkBoard(rows, seededRandom(1)).stackHeight()).toBeLessThanOrEqual(rows);
    }
    expect(junkBoard(10, seededRandom(1)).stackHeight()).toBe(10);
    expect(junkBoard(0, seededRandom(1)).isEmpty()).toBe(true);
  });

  it('never start out full, however the dice fall', () => {
    for (let seed = 0; seed < 300; seed += 1) {
      expect(junkBoard(10, seededRandom(seed)).fullRows()).toEqual([]);
    }
    // Every cell that can be a block is one.
    expect(junkBoard(10, () => 0.99).fullRows()).toEqual([]);
  });

  it('are about half blocks, with no column left out', () => {
    const blocks = Array.from({ length: BOARD_WIDTH }, () => 0);
    for (let seed = 0; seed < 300; seed += 1) {
      for (const row of junkBoard(10, seededRandom(seed)).toRows().slice(-10)) {
        [...row].forEach((cell, x) => (blocks[x]! += cell === '.' ? 0 : 1));
      }
    }
    for (const count of blocks) {
      // One cell in ten is the gap, and half of the rest are blocks.
      expect(count / 3000).toBeCloseTo(0.45, 1);
    }
  });
});
