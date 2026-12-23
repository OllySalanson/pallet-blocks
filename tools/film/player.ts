import { BOARD_HEIGHT, BOARD_WIDTH, BUFFER_ROWS } from '../../src/core/board';
import { Game } from '../../src/core/game';
import { shapeOf, type PieceKind, type Rotation } from '../../src/core/pieces';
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
    const best = bestMove(game, reached);
    if (best.hold) {
      press('KeyC', 'hold');
    }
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

/** The well as a number to a row, a bit to a cell, from the top. */
type Rows = readonly number[];
const FULL = (1 << BOARD_WIDTH) - 1;

interface Move {
  readonly hold: boolean;
  readonly rotation: Rotation;
  readonly x: number;
}

/** Every way a piece can be dropped into the well: the well it leaves, and how many rows go. */
function drops(rows: Rows, kind: PieceKind): { rotation: Rotation; x: number; rows: Rows; lines: number }[] {
  const out = [];
  for (const rotation of [0, 1, 2, 3] as const satisfies readonly Rotation[]) {
    const cells = shapeOf(kind, rotation);
    for (let x = -2; x < BOARD_WIDTH; x += 1) {
      if (cells.some(([cx]) => x + cx < 0 || x + cx >= BOARD_WIDTH)) {
        continue;
      }
      const hits = (y: number) =>
        cells.some(([cx, cy]) => y + cy >= BOARD_HEIGHT || (rows[y + cy]! >> (x + cx)) & 1);
      let y = BUFFER_ROWS - 2;
      if (hits(y)) {
        continue;
      }
      while (!hits(y + 1)) {
        y += 1;
      }
      const after = [...rows];
      for (const [cx, cy] of cells) {
        after[y + cy]! |= 1 << (x + cx);
      }
      const kept = after.filter((row) => row !== FULL);
      const lines = after.length - kept.length;
      out.push({ rotation, x, rows: [...Array.from({ length: lines }, () => 0), ...kept], lines });
    }
  }
  return out;
}

/** Only the best few places for a piece are looked at with the next one. */
const LOOK_AHEAD = 8;

/** The best place for this piece or the held one, with the piece after it in mind. */
function bestMove(game: Game, reached: boolean): Move {
  const rows = Array.from({ length: BOARD_HEIGHT }, (_, y) =>
    Array.from({ length: BOARD_WIDTH }, (_unused, x) => (game.board.get(x, y) ? 1 << x : 0)).reduce(
      (row, cell) => row | cell,
      0,
    ),
  );
  const [first, second] = game.preview;
  const current = game.piece!.kind;
  const choices = [
    { hold: false, kind: current, next: first! },
    { hold: true, kind: game.held ?? first!, next: game.held ? first! : second! },
  ];
  let best: Move | null = null;
  let bestCost = Infinity;
  for (const { hold, kind, next } of choices) {
    const likely = drops(rows, kind)
      .map((drop) => ({ ...drop, paid: rowsCost(drop.lines, drop.rows, reached) }))
      .map((drop) => ({ ...drop, left: drop.paid + wellCost(drop.rows) }))
      .sort((a, b) => a.left - b.left)
      .slice(0, LOOK_AHEAD);
    for (const { paid, ...drop } of likely) {
      for (const after of drops(drop.rows, next)) {
        const cost = paid + rowsCost(after.lines, after.rows, reached) + wellCost(after.rows);
        if (cost < bestCost) {
          best = { hold, rotation: drop.rotation, x: drop.x };
          bestCost = cost;
        }
      }
    }
  }
  return best ?? { hold: false, rotation: 0, x: game.piece!.x };
}

const heightOf = (rows: Rows): number => {
  const top = rows.findIndex((row) => row !== 0);
  return top < 0 ? 0 : rows.length - top;
};

/** Four rows at once are what it plays for, once it is high enough. Fewer are a waste, unless it is in trouble. */
function rowsCost(lines: number, rows: Rows, reached: boolean): number {
  if (lines === 0) {
    return 0;
  }
  const trouble = heightOf(rows) > 12;
  if (lines === 4) {
    return reached || trouble ? -400 : 400;
  }
  return trouble ? -20 * lines : 45 * lines;
}

/** How bad a well is to be left with: its holes, its bumps, its height, and blocks in the column kept open. */
function wellCost(rows: Rows): number {
  const heights = Array.from({ length: BOARD_WIDTH }, () => 0);
  let holes = 0;
  rows.forEach((row, y) => {
    for (let x = 0; x < BOARD_WIDTH; x += 1) {
      if ((row >> x) & 1) {
        heights[x] ||= BOARD_HEIGHT - y;
      } else if (heights[x]! > 0) {
        holes += 1;
      }
    }
  });
  const stack = heights.slice(0, OPEN);
  const bumps = stack.slice(1).reduce((sum, height, i) => sum + Math.abs(height - stack[i]!) ** 1.5, 0);
  return holes * 45 + bumps * 2 + Math.max(0, Math.max(...stack) - 9) * 12 + heights[OPEN]! * 25;
}
