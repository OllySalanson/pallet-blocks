import type { Rules } from '../core/rules';

/** What a rocket at the end of a game takes, by its size: 1989's three scores, at 1989's points. */
export const ROCKET_SCORES = [100_000, 150_000, 200_000] as const;

export type RocketSize = 1 | 2 | 3;

/** The rocket a game that has just been lost has earned, or null. The bigger the score, the bigger the rocket. */
export function rocketFor(rules: Pick<Rules, 'rockets'>, score: number): RocketSize | null {
  const size = ROCKET_SCORES.filter((least) => score >= least).length;
  return rules.rockets && size > 0 ? (size as RocketSize) : null;
}

/** It stands on its pad, smokes, lights its engine and goes. These are when each begins. */
export const SMOKE_MS = 900;
export const ENGINE_MS = 2500;
export const LIFT_OFF_MS = 3900;
/** By now it is long out of sight. */
export const ROCKET_MS = 9500;

/** How high it has climbed, in pixels, `elapsedMs` into the show: slowly at first, and then faster and faster. */
export function climbAt(elapsedMs: number): number {
  const seconds = Math.max(0, elapsedMs - LIFT_OFF_MS) / 1000;
  return Math.floor(4 * seconds + 3.2 * seconds ** 3);
}

/** What begins between one moment of the show and the next, for its sounds and its tune. */
export function rocketCues(fromMs: number, toMs: number): ('smoke' | 'engine' | 'liftOff')[] {
  const starts = [
    ['smoke', SMOKE_MS],
    ['engine', ENGINE_MS],
    ['liftOff', LIFT_OFF_MS],
  ] as const;
  return starts.filter(([, at]) => fromMs < at && toMs >= at).map(([cue]) => cue);
}
