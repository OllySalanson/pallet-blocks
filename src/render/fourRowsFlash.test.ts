import { describe, expect, it } from 'vitest';
import { FourRowsFlash } from './fourRowsFlash';

const PICTURE_MS = 1000 / 60;

/** When each drawn picture is white, in 1989's pictures, drawn every `everyMs` from `fromMs` through a stop of half a second. */
function whites(rows: number, everyMs: number, fromMs = 0): number[] {
  const flash = new FourRowsFlash();
  const white: number[] = [];
  for (let ms = fromMs; ms <= 500; ms += everyMs) {
    if (flash.isWhite(rows, ms)) {
      white.push(Math.round(ms / PICTURE_MS));
    }
  }
  return white;
}

describe('four rows going', () => {
  it("turns the screen white for one picture at a time, on 1989's beat of one in four", () => {
    expect(whites(4, PICTURE_MS)).toEqual([0, 8]);
  });

  it('flashes twice, under the three a second that can set off a seizure', () => {
    const flash = new FourRowsFlash();
    let flashes = 0;
    let lit = false;
    for (let ms = 0; ms <= 500; ms += 1) {
      const white = flash.isWhite(4, ms);
      flashes += white && !lit ? 1 : 0;
      lit = white;
    }
    expect(flashes).toBe(2);
  });

  it('misses neither flash when pictures are drawn late or far apart, and draws each once', () => {
    expect(whites(4, PICTURE_MS, PICTURE_MS)).toEqual([1, 8]);
    expect(whites(4, PICTURE_MS * 2, PICTURE_MS)).toEqual([1, 9]);
    expect(whites(4, 50)).toHaveLength(2);
  });

  it('flashes again for the next four', () => {
    const flash = new FourRowsFlash();
    expect(flash.isWhite(4, 0)).toBe(true);
    expect(flash.isWhite(4, 400)).toBe(true);
    expect(flash.isWhite(0, 0)).toBe(false);
    expect(flash.isWhite(4, PICTURE_MS)).toBe(true);
  });

  it('is for four rows and no fewer', () => {
    for (const rows of [0, 1, 2, 3]) {
      expect(whites(rows, PICTURE_MS)).toEqual([]);
    }
  });
});
