import { BOARD_HEIGHT, BOARD_WIDTH } from '../../src/core/board';
import { Game, pieceCells, type ActivePiece } from '../../src/core/game';
import type { Rotation } from '../../src/core/pieces';
import { seededRandom } from '../../src/core/random';
import { RULES, type GameType } from '../../src/core/rules';

/** One piece: its keys in order, ending in the drop, and what the drop leaves. */
export interface Turn {
  readonly keys: readonly string[];
  /** How long the rows it fills hold the game up, or 0. */
  readonly stopMs: number;
  /** How many rows high the stack then is. */
  readonly height: number;
}

/** Four rows at once go through the last column, which is kept open for them. */
const OPEN = BOARD_WIDTH - 1;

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
    const keys: string[] = [];
    const press = (code: string, action: Parameters<Game['press']>[0]) => {
      keys.push(code);
      game.press(action);
      game.release(action);
    };
    if ((game.piece!.kind === 'I') !== reached && (game.held === 'I' || game.piece!.kind === 'I')) {
      press('KeyC', 'hold');
    }
    const best = bestPlace(game, reached);
    if (best.rotation === 3) {
      press('KeyZ', 'rotateCCW');
    } else {
      for (let i = 0; i < best.rotation; i += 1) {
        press('KeyX', 'rotateCW');
      }
    }
    for (let from = NaN; game.piece!.x !== best.x && game.piece!.x !== from;) {
      // Up against the stack it goes no further, and drops where it is.
      from = game.piece!.x;
      if (from > best.x) {
        press('ArrowLeft', 'left');
      } else {
        press('ArrowRight', 'right');
      }
    }
    const lines = game.lines;
    press('Space', 'hardDrop');
    turns.push({
      keys,
      stopMs: rules.clearMs[game.lines - lines - 1] ?? 0,
      height: game.board.stackHeight(),
    });
  }
  return turns;
}

function bestPlace(game: Game, useOpen: boolean): ActivePiece {
  const kind = game.piece!.kind;
  let best: ActivePiece | null = null;
  let bestCost = Infinity;
  for (const rotation of [0, 1, 2, 3] as const satisfies readonly Rotation[]) {
    for (let x = -2; x < BOARD_WIDTH; x += 1) {
      let y = game.piece!.y;
      if (game.board.collides(kind, rotation, x, y)) {
        continue;
      }
      while (!game.board.collides(kind, rotation, x, y + 1)) {
        y += 1;
      }
      const piece = { kind, rotation, x, y };
      const cost = costOf(game, piece, useOpen);
      if (cost < bestCost) {
        best = piece;
        bestCost = cost;
      }
    }
  }
  return best!;
}

function costOf(game: Game, piece: ActivePiece, useOpen: boolean): number {
  const filled = new Set(pieceCells(piece).map(([x, y]) => `${x},${y}`));
  const at = (x: number, y: number) => filled.has(`${x},${y}`) || game.board.isBlocked(x, y);
  const heights: number[] = [];
  let holes = 0;
  for (let x = 0; x < OPEN; x += 1) {
    let top = BOARD_HEIGHT;
    for (let y = 0; y < BOARD_HEIGHT; y += 1) {
      if (at(x, y)) {
        top = Math.min(top, y);
      } else if (top < y) {
        holes += 1;
      }
    }
    heights.push(BOARD_HEIGHT - top);
  }
  const bumps = heights.slice(1).reduce((sum, height, i) => sum + Math.abs(height - heights[i]!) ** 1.5, 0);
  const inOpen = pieceCells(piece).filter(([x]) => x === OPEN).length;
  const open = inOpen === 0 ? 0 : useOpen && inOpen === 4 ? -500 : 500;
  return holes * 60 + bumps + Math.max(...heights) * 2 + open;
}
