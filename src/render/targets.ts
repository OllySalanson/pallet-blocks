import type { TwoPlayerChoice } from '../app/screens';

/** Something on a screen that a finger can tap. */
export type Target =
  /** A line of the menu that is up, from its top or its left. */
  | { readonly kind: 'item'; readonly index: number }
  /** A number in one of the grids. */
  | { readonly kind: 'grid'; readonly on: 'level' | 'height'; readonly at: number }
  /** Something to choose for a game for two. */
  | { readonly kind: 'choice'; readonly on: TwoPlayerChoice; readonly at: number }
  /** The button in the title bar: pause while playing, back from the grids. */
  | { readonly kind: 'back' }
  /** Where a name is written, and what may be done with it. */
  | { readonly kind: 'name' | 'save' | 'skip' };

export interface PlacedTarget {
  readonly target: Target;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** A finger may miss by this much, in the game's own pixels. */
export const TAP_MARGIN = 8;

/** What a tap at (`x`, `y`) is on: the nearest thing within reach of it, or null. */
export function targetAt(placed: readonly PlacedTarget[], x: number, y: number): Target | null {
  let nearest: Target | null = null;
  let least = TAP_MARGIN + 1;
  for (const { target, ...box } of placed) {
    const across = Math.max(box.x - x, 0, x - (box.x + box.width));
    const down = Math.max(box.y - y, 0, y - (box.y + box.height));
    const miss = Math.hypot(across, down);
    if (miss < least) {
      nearest = target;
      least = miss;
    }
  }
  return nearest;
}
