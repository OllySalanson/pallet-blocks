import { describe, expect, it } from 'vitest';
import { A_TYPE, B_TYPE, MARATHON } from '../core/rules';
import {
  ENGINE_MS,
  LIFT_OFF_MS,
  ROCKET_MS,
  SMOKE_MS,
  climbAt,
  rocketCues,
  rocketFor,
  type RocketSize,
} from './rocket';
import { ROCKETS, ROCKET_COLOURS } from '../render/rockets';

describe('a rocket for a great score', () => {
  it('goes up from 100,000 in A-TYPE, and is bigger from 150,000 and from 200,000', () => {
    const sizes = [0, 99_999, 100_000, 149_999, 150_000, 199_999, 200_000, 999_999].map((score) =>
      rocketFor(A_TYPE, score),
    );
    expect(sizes).toEqual([null, null, 1, 1, 2, 2, 3, 3]);
  });

  it("is A-TYPE's alone: the points of the others are not the same points, or not all there is to it", () => {
    expect(rocketFor(MARATHON, 500_000)).toBeNull();
    expect(rocketFor(B_TYPE, 500_000)).toBeNull();
  });

  it('smokes, then lights its engine, then goes, each once', () => {
    const heard: string[] = [];
    for (let ms = 0; ms < ROCKET_MS; ms += 17) {
      heard.push(...rocketCues(ms, ms + 17));
    }
    expect(heard).toEqual(['smoke', 'engine', 'liftOff']);
    expect(SMOKE_MS).toBeLessThan(ENGINE_MS);
    expect(ENGINE_MS).toBeLessThan(LIFT_OFF_MS);
  });

  it('stands until then, climbs faster and faster, and is out of sight before the end', () => {
    expect(climbAt(0)).toBe(0);
    expect(climbAt(LIFT_OFF_MS)).toBe(0);
    const steps = [1000, 2000, 3000, 4000].map((ms) => climbAt(LIFT_OFF_MS + ms));
    const gains = steps.map((at, i) => at - (steps[i - 1] ?? 0));
    expect(gains).toEqual([...gains].sort((a, b) => a - b));
    // The screen is 208 high, and the flame of the biggest is not twenty.
    expect(climbAt(ROCKET_MS)).toBeGreaterThan(208 + 20);
  });
});

describe('the pictures of the rockets', () => {
  const sizes = [1, 2, 3] as const satisfies readonly RocketSize[];

  it('get taller and wider with the score', () => {
    const [small, middle, big] = sizes.map((size) => ({
      height: ROCKETS[size].length,
      width: ROCKETS[size][0]!.length,
    }));
    expect(small!.height).toBeLessThan(middle!.height);
    expect(middle!.height).toBeLessThan(big!.height);
    expect(small!.width).toBeLessThan(middle!.width);
    expect(middle!.width).toBeLessThan(big!.width);
  });

  it.each(sizes)('%i is all one width, the same on both sides, and in colours there are', (size) => {
    for (const row of ROCKETS[size]) {
      expect(row).toHaveLength(ROCKETS[size][0]!.length);
      // Its shape is even; its shine is on the left and its shade on the right.
      const shape = [...row].map((letter) => letter !== '.');
      expect(shape).toEqual([...shape].reverse());
      for (const letter of row) {
        expect(letter === '.' || letter in ROCKET_COLOURS, letter).toBe(true);
      }
    }
  });
});
