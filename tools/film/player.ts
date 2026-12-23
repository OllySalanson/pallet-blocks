import { BOARD_WIDTH, BUFFER_ROWS, VISIBLE_ROWS } from '../../src/core/board';
import { Game, type GameAction } from '../../src/core/game';
import { bestMove, playMove } from '../../src/core/placer';
import { seededRandom, type Random } from '../../src/core/random';
import { RULES, type GameType } from '../../src/core/rules';
import { Round } from '../../src/core/versus';

/** One piece: its keys in order, ending in the drop, and what the drop leaves. */
export interface Turn {
  readonly keys: readonly string[];
  /** How long the rows it fills hold the game up, or 0. */
  readonly stopMs: number;
  /** How many rows high the stack then is. */
  readonly height: number;
}

/** The key for each thing a move asks for. */
const KEYS: Partial<Record<GameAction, string>> = {
  hold: 'KeyC',
  rotateCW: 'KeyX',
  rotateCCW: 'KeyZ',
  left: 'ArrowLeft',
  right: 'ArrowRight',
  hardDrop: 'Space',
};

/**
 * Plays a seeded game as a good player would, and gives back its key presses:
 * a neat stack with one column open, and four rows at once down it. The stack
 * is let grow to `high` rows first, and is then brought back down.
 */
export function plan(seed: number, pieces: number, high: number, type: GameType, height = 0): Turn[] {
  const rules = RULES[type];
  const game = new Game({ rules, height, random: seededRandom(seed), clearDelayMs: 0 });
  const turns: Turn[] = [];
  let reached = false;
  while (turns.length < pieces && !game.isOver) {
    reached ||= game.board.stackHeight() >= high;
    const lines = game.lines;
    const keys = playMove(game, bestMove(game, reached)).map((action) => KEYS[action]!);
    turns.push({
      keys,
      stopMs: rules.clearMs[game.lines - lines - 1] ?? 0,
      height: game.board.stackHeight(),
    });
  }
  return turns;
}

/** The falling piece is in these rows from the top, so they say nothing of the stack. */
const TOP_ROWS = 4;

/**
 * Plays a match for two as it goes. What BLUE sends, and when, hangs on how fast
 * each of them is, so it cannot be planned: the well is looked at after every
 * piece, and must be just as the rules say but for rows come up from below.
 */
export class Duel {
  private readonly luck: Random;
  private readonly yourHeight: number;
  private readonly blueHeight: number;
  private game!: Game;
  private gap = 0;

  constructor(seed: number, yourHeight: number, blueHeight: number) {
    this.yourHeight = yourHeight;
    this.blueHeight = blueHeight;
    this.luck = seededRandom(seed);
    this.nextRound();
  }

  nextRound(): void {
    const round = new Round({
      yourHeight: this.yourHeight,
      blueHeight: this.blueHeight,
      pace: 0,
      random: this.luck,
    });
    this.game = round.you;
    this.gap = round.gap;
  }

  /** The keys for the next piece. */
  keys(): string[] {
    const { game } = this;
    const keys = playMove(game, bestMove(game)).map((action) => KEYS[action]!);
    while (game.phase === 'clearing') {
      game.update(1);
    }
    return keys;
  }

  /**
   * How many rows have come up, by the filled squares now `seen` in the well,
   * or null until they are as they should be and the next piece is out: full
   * rows are gone some while before it is, and keys pressed then are lost.
   */
  follow(seen: readonly string[]): number | null {
    const { board } = this.game;
    const filled = (x: number, y: number) =>
      y < VISIBLE_ROWS ? board.isBlocked(x, y + BUFFER_ROWS) : x !== this.gap;
    for (let up = 0; up <= VISIBLE_ROWS; up += 1) {
      const same = seen.every(
        (row, y) =>
          y < TOP_ROWS ||
          Array.from({ length: BOARD_WIDTH }, (_, x) => x).every(
            (x) => (row[x] === '#') === filled(x, y + up),
          ),
      );
      const dealt = seen
        .slice(0, TOP_ROWS)
        .some((row, y) => [...row].some((square, x) => square === '#' && !filled(x, y + up)));
      if (same && dealt) {
        board.pushUp(up, this.gap);
        return up;
      }
    }
    return null;
  }
}
