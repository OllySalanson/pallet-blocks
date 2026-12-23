import type { Game } from '../core/game';
import { LINE_NAMES } from '../core/scoring';

/** One line of the count at the end of a game that was won, as far as it has got. */
export interface TallyRow {
  readonly label: string;
  /** How many of them have been counted, and what each pays. Drops are counted in points, and have neither. */
  readonly count: number | null;
  readonly each: number | null;
  readonly points: number;
}

export interface Tally {
  /** The lines begun so far, from the top. */
  readonly rows: readonly TallyRow[];
  readonly total: number;
  /** How many times the count has moved on, for a sound to follow. */
  readonly ticks: number;
  readonly done: boolean;
}

/** The count waits this long before each of its lines. */
const ROW_GAP_MS = 400;
/** One, two, three or four rows are counted this far apart. */
const CLEAR_MS = 150;
/** Drops go up in this many steps at most, however many points they came to. */
const DROP_STEPS = 24;
const DROP_MS = 40;

/**
 * The count at the end of a game that was won, `elapsedMs` into it: singles,
 * then doubles, triples and fours, each at what it pays on this level, and the
 * drops last. It ends on the game's score.
 */
export function tallyAt(
  game: Pick<Game, 'rules' | 'clears' | 'dropPoints' | 'level' | 'score'>,
  elapsedMs: number,
): Tally {
  const rows: TallyRow[] = [];
  let ticks = 0;
  let total = 0;
  let startsAt = ROW_GAP_MS;
  let done = true;

  /** How many of a line's `steps` have been counted, or null before it has begun. */
  const counted = (steps: number, stepMs: number): number | null => {
    const since = elapsedMs - startsAt;
    startsAt += steps * stepMs + ROW_GAP_MS;
    const at = since < 0 ? null : Math.min(steps, Math.floor(since / stepMs));
    done &&= at === steps;
    ticks += at ?? 0;
    return at;
  };

  game.clears.forEach((times, i) => {
    const each = game.rules.points({
      lines: i + 1,
      spin: 'none',
      level: game.level,
      combo: 0,
      backToBack: false,
      perfectClear: false,
    });
    const count = counted(times, CLEAR_MS);
    if (count !== null) {
      rows.push({ label: LINE_NAMES[i + 1]!, count, each, points: count * each });
      total += count * each;
    }
  });

  const steps = Math.min(DROP_STEPS, game.dropPoints);
  const step = counted(steps, DROP_MS);
  if (step !== null) {
    const points = steps === 0 ? 0 : Math.round((game.dropPoints * step) / steps);
    rows.push({ label: 'DROPS', count: null, each: null, points });
    total += points;
  }
  return { rows, total: done ? game.score : Math.min(total, game.rules.mostPoints), ticks, done };
}
