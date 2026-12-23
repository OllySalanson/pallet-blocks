import { describe, expect, it } from 'vitest';
import { TAP_MARGIN, targetAt, type PlacedTarget } from './targets';

const item = (index: number): PlacedTarget => ({
  target: { kind: 'item', index },
  x: 20,
  y: 100 + index * 13,
  width: 90,
  height: 13,
});
const menu = [0, 1, 2].map(item);

describe('what a tap is on', () => {
  it('is the line under the finger', () => {
    expect(targetAt(menu, 60, 106)).toEqual({ kind: 'item', index: 0 });
    expect(targetAt(menu, 60, 120)).toEqual({ kind: 'item', index: 1 });
  });

  it('is the nearest one when it just misses, and nothing when it is far off', () => {
    expect(targetAt(menu, 60, 100 - TAP_MARGIN)).toEqual({ kind: 'item', index: 0 });
    expect(targetAt(menu, 114, 130)).toEqual({ kind: 'item', index: 2 });
    expect(targetAt(menu, 60, 80)).toBeNull();
    expect(targetAt([], 60, 106)).toBeNull();
  });
});
