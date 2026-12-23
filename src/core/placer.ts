import { BOARD_HEIGHT, BOARD_WIDTH, BUFFER_ROWS } from './board';
import type { Game, GameAction } from './game';
import { shapeOf, type PieceKind, type Rotation } from './pieces';

/** Four rows at once go through the last column, which is kept open for them. */
const OPEN = BOARD_WIDTH - 1;

/** How a player minds the height of the stack. */
export interface Style {
  /** Above this it is worth clearing fewer than four rows at once. */
  readonly trouble: number;
  /** Above this every row costs. */
  readonly low: number;
  /** In trouble, what each row cleared is worth, and whether the open column still matters. */
  readonly dig: number;
  readonly keepOpen: boolean;
}

/** Lets it grow for the sake of four rows at once. */
export const BOLD: Style = { trouble: 12, low: 9, dig: 20, keepOpen: true };
/** Has another player's rows to fear. */
export const CAREFUL: Style = { trouble: 8, low: 6, dig: 60, keepOpen: false };

/** The well as a number to a row, a bit to a cell, from the top. */
type Rows = readonly number[];
const FULL = (1 << BOARD_WIDTH) - 1;

interface Move {
  readonly hold: boolean;
  readonly rotation: Rotation;
  readonly x: number;
}

interface Drop {
  readonly rotation: Rotation;
  readonly x: number;
  readonly rows: Rows;
  readonly lines: number;
}

/** Every way a piece can be dropped into the well: the well it leaves, and how many rows go. */
function drops(rows: Rows, kind: PieceKind): Drop[] {
  const out: Drop[] = [];
  for (const rotation of [0, 1, 2, 3] as const) {
    const cells = shapeOf(kind, rotation);
    const left = Math.min(...cells.map(([cx]) => cx));
    const right = Math.max(...cells.map(([cx]) => cx));
    for (let x = -left; x + right < BOARD_WIDTH; x += 1) {
      const hits = (y: number) => {
        for (const [cx, cy] of cells) {
          if (y + cy >= BOARD_HEIGHT || (rows[y + cy]! >> (x + cx)) & 1) {
            return true;
          }
        }
        return false;
      };
      let y = BUFFER_ROWS - 2;
      if (hits(y)) {
        continue;
      }
      while (!hits(y + 1)) {
        y += 1;
      }
      let after = [...rows];
      let lines = 0;
      for (const [cx, cy] of cells) {
        after[y + cy]! |= 1 << (x + cx);
        lines += after[y + cy] === FULL ? 1 : 0;
      }
      if (lines > 0) {
        after = after.filter((row) => row !== FULL);
        after.unshift(...new Array<number>(lines).fill(0));
      }
      out.push({ rotation, x, rows: after, lines });
    }
  }
  return out;
}

/** Only the best few places for a piece are looked at with the next one. */
const LOOK_AHEAD = 8;

/**
 * The best place for this piece or the held one, with the piece after it in
 * mind: a neat stack with one column open, and four rows at once down it.
 * Until the stack has `reached` the height it is after, it only builds.
 */
export function bestMove(game: Game, reached = true, style: Style = BOLD): Move {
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
      .map((drop) => ({ ...drop, paid: rowsCost(drop.lines, drop.rows, reached, style) }))
      .map((drop) => ({ ...drop, left: drop.paid + wellCost(drop.rows, style) }))
      .sort((a, b) => a.left - b.left)
      .slice(0, LOOK_AHEAD);
    for (const { paid, ...drop } of likely) {
      for (const after of drops(drop.rows, next)) {
        const cost = paid + rowsCost(after.lines, after.rows, reached, style) + wellCost(after.rows, style);
        if (cost < bestCost) {
          best = { hold, rotation: drop.rotation, x: drop.x };
          bestCost = cost;
        }
      }
    }
  }
  return best ?? { hold: false, rotation: 0, x: game.piece!.x };
}

/** Makes a move as a player would, hold, turns, slides and the drop, and gives back what was pressed. */
export function playMove(game: Game, move: Move): GameAction[] {
  const pressed: GameAction[] = [];
  const press = (action: GameAction) => {
    pressed.push(action);
    game.press(action);
    game.release(action);
  };
  if (move.hold) {
    press('hold');
  }
  if (move.rotation === 3) {
    press('rotateCCW');
  } else {
    for (let i = 0; i < move.rotation; i += 1) {
      press('rotateCW');
    }
  }
  for (let from = NaN; game.piece && game.piece.x !== move.x && game.piece.x !== from;) {
    // Up against the stack it goes no further, and drops where it is.
    from = game.piece.x;
    press(from > move.x ? 'left' : 'right');
  }
  press('hardDrop');
  return pressed;
}

const heightOf = (rows: Rows): number => {
  const top = rows.findIndex((row) => row !== 0);
  return top < 0 ? 0 : rows.length - top;
};

/** Four rows at once are what it plays for, once it is high enough. Fewer are a waste, unless it is in trouble. */
function rowsCost(lines: number, rows: Rows, reached: boolean, style: Style): number {
  if (lines === 0) {
    return 0;
  }
  const trouble = heightOf(rows) > style.trouble;
  if (lines === 4) {
    return reached || trouble ? -400 : 400;
  }
  return trouble ? -style.dig * lines : 45 * lines;
}

/** How bad a well is to be left with: its holes, its bumps, its height, and blocks in the column kept open. */
function wellCost(rows: Rows, style: Style): number {
  const heights = new Array<number>(BOARD_WIDTH).fill(0);
  let holes = 0;
  // The columns with a block in them so far, from the top down.
  let covered = 0;
  for (let y = 0; y < BOARD_HEIGHT; y += 1) {
    const row = rows[y]!;
    holes += countBits(covered & ~row);
    for (let fresh = row & ~covered; fresh !== 0; fresh &= fresh - 1) {
      heights[31 - Math.clz32(fresh & -fresh)] = BOARD_HEIGHT - y;
    }
    covered |= row;
  }
  let bumps = 0;
  let highest = 0;
  for (let x = 0; x < OPEN; x += 1) {
    highest = Math.max(highest, heights[x]!);
    if (x > 0) {
      bumps += BUMP_COST[Math.abs(heights[x]! - heights[x - 1]!)]!;
    }
  }
  const last = heights[OPEN]!;
  const open = style.keepOpen || Math.max(highest, last) <= style.trouble;
  const lastCost = open ? last * 25 : BUMP_COST[Math.abs(last - heights[OPEN - 1]!)]! * 2;
  return holes * 45 + bumps * 2 + Math.max(0, highest - style.low) * 12 + lastCost;
}

const BUMP_COST = Array.from({ length: BOARD_HEIGHT + 1 }, (_, step) => step ** 1.5);

function countBits(bits: number): number {
  let count = 0;
  for (let left = bits; left !== 0; left &= left - 1) {
    count += 1;
  }
  return count;
}
