import { BOARD_WIDTH, BUFFER_ROWS, VISIBLE_ROWS, type CellValue } from '../core/board';
import { pieceCells, type Game } from '../core/game';
import { shapeOf, type PieceKind } from '../core/pieces';
import { handheldPictures } from '../core/rules';
import type { Banner } from '../app/callouts';
import { ENGINE_MS, LIFT_OFF_MS, SMOKE_MS, climbAt, type RocketSize } from '../app/rocket';
import { tallyAt } from '../app/tally';
import { TOP_SIZE, type ScoreEntry } from '../app/highScores';
import {
  CURTAIN_ROW_MS,
  GO_MS,
  GRID_COLUMNS,
  GRID_HEIGHTS,
  GRID_LEVELS,
  HEIGHT_COLUMNS,
  PAUSE_ITEMS,
  READY_MS,
  RESULT_ITEMS,
  type PlayedWith,
  type Screen,
} from '../app/screens';
import {
  BACKDROP,
  BACKDROP_BAND,
  BAR,
  BAR_MUTED,
  BAR_TEXT,
  BLOCK_TONES,
  CREAM,
  CREAM_DIM,
  CREAM_LIT,
  FRAME,
  GOLD,
  GOLD_WASH,
  INK,
  INK_SOFT,
  RED,
  SHADOW,
  TITLE_DEPTH,
  TITLE_FILL,
  TITLE_RIM,
  WELL,
  WELL_GRID,
  type BlockTones,
} from './palette';
import { ROCKETS, ROCKET_COLOURS } from './rockets';
import { targetAt, type PlacedTarget, type Target } from './targets';
import type { PixelFont, TextStyle } from './pixelFont';

/** The game's own resolution. It is drawn at this size and scaled up by whole pixels. */
export const SCREEN_WIDTH = 256;
export const SCREEN_HEIGHT = 208;

export const CELL = 8;
const BAR_HEIGHT = 16;

/** The well: a cream window with a dark field inset two pixels inside its frame. */
const WELL_FRAME = { x: 85, y: 21, width: 86, height: 166 };
const FIELD_X = WELL_FRAME.x + 3;
const FIELD_Y = WELL_FRAME.y + 3;
const FIELD_WIDTH = BOARD_WIDTH * CELL;
const FIELD_HEIGHT = VISIBLE_ROWS * CELL;

/**
 * The buffer row just above the field shows above the well, between it and the
 * title bar, so a piece a high stack pushes up there is still seen whole.
 */
const PEEK_ROW = BUFFER_ROWS - 1;

/** How far below the top of the field a board row is drawn, or null for a buffer row out of sight. */
export function rowOffset(boardY: number): number | null {
  return boardY >= PEEK_ROW ? (boardY - BUFFER_ROWS) * CELL : null;
}

/**
 * The top board row drawn on a screen. The results window covers the top of
 * the well but not the strip above it, so there the buffer row is left out
 * rather than poke out above the window as a stub.
 */
export function topRowShown(screen: Screen): number {
  return screen.kind === 'results' ? BUFFER_ROWS : PEEK_ROW;
}

/**
 * Whether the pieces are on show: the stack, the falling piece, HOLD and the
 * NEXT queue. They are all hidden while paused, so a pause is not a free look
 * at the board or a free moment to plan the queue.
 */
export function piecesShown(screen: Screen): boolean {
  return screen.kind !== 'paused';
}

const COLUMN_WIDTH = 74;
const LEFT_X = 5;
const RIGHT_X = SCREEN_WIDTH - 5 - COLUMN_WIDTH;

const HOLD_BOX = { x: LEFT_X, y: 21, width: COLUMN_WIDTH, height: 42 };
const STATS_BOX = { x: LEFT_X, y: 67, width: COLUMN_WIDTH, height: 58 };
const CALLOUT_BOX = { x: LEFT_X, y: 129, width: COLUMN_WIDTH, height: 58 };
const NEXT_BOX = { x: RIGHT_X, y: 21, width: COLUMN_WIDTH, height: 124 };
const BEST_BOX = { x: RIGHT_X, y: 149, width: COLUMN_WIDTH, height: 38 };

/** The grid of levels, alone or with the heights beside it, and under them the best scores of what is chosen. */
const GRID_BOX = { y: 46, height: 64 };
const LEVELS_WIDTH = 130;
const HEIGHTS_WIDTH = 86;
const GRIDS_GAP = 8;
const TOP_BOX = { x: 53, y: 118, width: 150, height: 60 };
const GRID_CELL = { width: 23, height: 18 };

/** The windows of the levels and, for a game that has them, the heights: centred on the screen together. */
export function gridBoxes(withHeights: boolean): { levels: Rect; heights: Rect | null } {
  const width = LEVELS_WIDTH + (withHeights ? GRIDS_GAP + HEIGHTS_WIDTH : 0);
  const x = Math.floor((SCREEN_WIDTH - width) / 2);
  return {
    levels: { ...GRID_BOX, x, width: LEVELS_WIDTH },
    heights: withHeights ? { ...GRID_BOX, x: x + LEVELS_WIDTH + GRIDS_GAP, width: HEIGHTS_WIDTH } : null,
  };
}

/** Where a number stands in a grid of `columns` in a window. Neighbours share the line between them. */
export function gridCell(box: Rect, columns: number, at: number): Rect {
  const across = GRID_CELL.width - 1;
  const down = GRID_CELL.height - 1;
  return {
    x: box.x + Math.floor((box.width - (columns * across + 1)) / 2) + (at % columns) * across,
    y: box.y + 20 + Math.floor(at / columns) * down,
    ...GRID_CELL,
  };
}

/** The rocket's pad stands here, under this many stars. */
const PAD_Y = SCREEN_HEIGHT - BAR_HEIGHT - 24;
const STARS = 46;

/** A puff of smoke is seen for this long, and there is a new one this often, until the rocket is well away. */
const PUFF_MS = 1900;
const PUFF_EVERY_MS = 85;
const LAST_PUFF_MS = LIFT_OFF_MS + 1400;

/** The smoke about a rocket's pad: how far each puff is from its middle, how big it is, and which of three shades. */
export function smokePuffs(
  elapsedMs: number,
): readonly { readonly x: number; readonly y: number; readonly radius: number; readonly tone: number }[] {
  const puffs = [];
  for (let i = 0; SMOKE_MS + i * PUFF_EVERY_MS <= Math.min(elapsedMs, LAST_PUFF_MS); i += 1) {
    const born = SMOKE_MS + i * PUFF_EVERY_MS;
    const age = (elapsedMs - born) / PUFF_MS;
    if (age >= 1) {
      continue;
    }
    // There is more of it, and it goes further, once the engine is lit.
    const force = born >= ENGINE_MS ? 1 : 0.45;
    const side = i % 2 === 0 ? 1 : -1;
    puffs.push({
      x: side * (6 + (40 + ((i * 17) % 34)) * force * Math.sqrt(age)),
      y: -((i * 7) % 9) * force * age * 2,
      radius: Math.max(1, Math.round((2 + 7 * force) * Math.sin(Math.PI * Math.min(1, age * 0.75 + 0.25)))),
      tone: i % 3,
    });
  }
  return puffs;
}

/** The window over a finished game: its count, and then its results. */
const RESULTS_BOX = { x: 28, y: 22, width: SCREEN_WIDTH - 56, height: 164 };

/** What the results say of a game. One with an end to reach says how high it began, and how it went. */
export function resultStats(
  game: Pick<Game, 'rules' | 'won' | 'score' | 'level' | 'height' | 'linesShown'>,
): readonly (readonly [string, string])[] {
  const level = ['LEVEL', String(game.level)] as const;
  const lines = ['LINES', String(game.linesShown)] as const;
  const score = ['SCORE', formatScore(game.score)] as const;
  if (game.rules.goalLines === null) {
    return [score, level, lines];
  }
  const height = ['HEIGHT', String(game.height)] as const;
  return game.won ? [score, level, height] : [level, height, lines];
}

/** A menu's settings stand in a column this far in from their labels. */
const MENU_VALUE_X = 36;

/** Full rows are wiped from the middle out in this long, however many go; the rest of the stop is held. */
const WIPE_MS = 320;

/** When full rows turn solid in A-TYPE and B-TYPE, and when they come back, in the 1989 handheld's pictures: three times each. */
const FLASH_TURNS = [2, 12, 22, 32, 42, 52].map(handheldPictures);
const FLASH_GONE_MS = handheldPictures(62);

/** How A-TYPE's and B-TYPE's full rows look `elapsedMs` into the stop: solid and back, three times over, and then gone. */
export function flashingRows(elapsedMs: number): 'blocks' | 'solid' | 'gone' {
  if (elapsedMs >= FLASH_GONE_MS) {
    return 'gone';
  }
  return FLASH_TURNS.filter((turn) => turn <= elapsedMs).length % 2 === 1 ? 'solid' : 'blocks';
}

/** How long a callout stays up. */
export const CALLOUT_MS = 1800;
/** Callouts and banners blink this long as they arrive, then hold steady. */
const ARRIVAL_BLINK_MS = 240;
/** The curtain greys the field and then the peeking row above it. */
const CURTAIN_ALL_ROWS = VISIBLE_ROWS + 1;
const LOCK_FLASH_MS = 90;
const DROP_TRAIL_MS = 140;
const DROP_BUMP_MS = 70;
/** A refused hold shakes the held piece side to side, a step every this long. */
const HOLD_SHAKE_STEP_MS = 40;
const HOLD_SHAKE = [-2, 2, -1, 1] as const;

/** A piece resting on the stack darkens in these steps as its lock delay runs out. */
const LOCK_SHADES = [0, 0.15, 0.3, 0.45] as const;

/**
 * How much of the well's dark is laid over a piece `progress` (0 to 1) through
 * its lock delay: none while it has time, more as the lock comes, so a player
 * sliding a piece along the stack can see how long is left.
 */
export function lockShade(progress: number): number {
  const step = Math.floor(Math.min(Math.max(progress, 0), 1) * LOCK_SHADES.length);
  return LOCK_SHADES[Math.min(step, LOCK_SHADES.length - 1)]!;
}

/** How far the held piece is pushed sideways `elapsedMs` after a refused hold. */
export function holdShakeOffset(elapsedMs: number): number {
  if (elapsedMs < 0) {
    return 0;
  }
  return HOLD_SHAKE[Math.floor(elapsedMs / HOLD_SHAKE_STEP_MS)] ?? 0;
}

interface Rect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface Callout {
  readonly lines: readonly string[];
  readonly points: number;
  readonly atMs: number;
}

/** A banner, and when it went up. */
export interface ShownBanner extends Banner {
  readonly atMs: number;
}

export interface DropTrail {
  readonly columns: readonly { readonly x: number; readonly fromY: number; readonly toY: number }[];
  readonly kind: PieceKind;
  readonly atMs: number;
}

export interface LockFlash {
  readonly cells: readonly (readonly [number, number])[];
  readonly atMs: number;
}

/** A line of a menu, and its setting if it has one. */
export interface MenuItem {
  readonly label: string;
  readonly value?: string;
}

/** Everything the renderer needs to draw one frame. */
export interface SceneState {
  readonly screen: Screen;
  readonly game: Game | null;
  readonly nowMs: number;
  /** The clock callouts, banners, flashes and trails are timed by; it stands still while paused. */
  readonly effectsMs: number;
  readonly muted: boolean;
  /** Whether the game has keyboard focus. Without it, keys go to the host page. */
  readonly focused: boolean;
  /** The help bar names what there is to press. A pad's d-pad spells a name, and fingers have buttons drawn for them. */
  readonly playedWith: PlayedWith;
  /** Whether everything behind the pieces and the windows is white: four rows flash (`FourRowsFlash`). */
  readonly white: boolean;
  readonly playerName: string | null;
  readonly titleItems: readonly MenuItem[];
  readonly best: number;
  readonly table: readonly ScoreEntry[];
  readonly tableTitle: string;
  /** Row of `table` to pick out, or -1. */
  readonly highlight: number;
  readonly callout: Callout | null;
  readonly banner: ShownBanner | null;
  readonly trail: DropTrail | null;
  readonly flash: LockFlash | null;
  /** When hold was last pressed for a piece that had already used it, or null. */
  readonly holdRefusedAtMs: number | null;
}

const TITLE_TEXT: TextStyle = { color: TITLE_FILL, outline: TITLE_RIM, depth: { color: TITLE_DEPTH, px: 1 } };

export class SceneRenderer {
  private readonly ctx: CanvasRenderingContext2D;
  private readonly font: PixelFont;
  /** What there is to tap in the picture last drawn. */
  private targets: PlacedTarget[] = [];

  constructor(ctx: CanvasRenderingContext2D, font: PixelFont) {
    this.ctx = ctx;
    this.font = font;
  }

  /** What a tap at a place on the screen, in its own pixels, is on. */
  targetAt(x: number, y: number): Target | null {
    return targetAt(this.targets, x, y);
  }

  /** Where a thing to tap was last drawn. */
  placeOf(kind: Target['kind']): Rect | null {
    return this.targets.find(({ target }) => target.kind === kind) ?? null;
  }

  draw(state: SceneState): void {
    const ctx = this.ctx;
    this.targets = [];
    ctx.imageSmoothingEnabled = false;
    this.backdrop(state.white);

    if (state.screen.kind === 'title') {
      this.titleScreen(state);
    } else if (state.screen.kind === 'levels') {
      this.levelsScreen(state, state.screen);
    } else if (state.screen.kind === 'rocket') {
      this.rocketShow(state.screen.size, state.screen.elapsedMs);
    } else {
      this.playfield(state);
      if (state.screen.kind === 'paused') {
        this.pauseMenu(state.screen.cursor);
      } else if (state.screen.kind === 'nameEntry') {
        this.nameEntry(state, state.screen.name);
      } else if (state.screen.kind === 'tally') {
        this.tally(state, state.screen.elapsedMs);
      } else if (state.screen.kind === 'results') {
        this.results(state, state.screen.cursor);
      }
    }

    this.titleBar(state);
    this.helpBar(helpFor(state.screen, state.nowMs, state.focused, state.playedWith));
  }

  // --- Chrome ----------------------------------------------------------------

  private backdrop(white: boolean): void {
    const ctx = this.ctx;
    ctx.fillStyle = white ? CREAM_LIT : BACKDROP;
    ctx.fillRect(0, 0, SCREEN_WIDTH, SCREEN_HEIGHT);
    if (white) {
      return;
    }
    // Two-pixel bands, the way the party screens of the handheld games are never one flat colour.
    ctx.fillStyle = BACKDROP_BAND;
    for (let y = 2; y < SCREEN_HEIGHT; y += 4) {
      ctx.fillRect(0, y, SCREEN_WIDTH, 2);
    }
  }

  private titleBar(state: SceneState): void {
    const ctx = this.ctx;
    ctx.fillStyle = BAR;
    ctx.fillRect(0, 0, SCREEN_WIDTH, BAR_HEIGHT);
    ctx.fillStyle = FRAME;
    ctx.fillRect(0, BAR_HEIGHT, SCREEN_WIDTH, 1);
    const textY = Math.floor((BAR_HEIGHT - this.font.capHeight) / 2);
    this.text('PALLET BLOCKS', 6, textY, { color: GOLD });
    let right = SCREEN_WIDTH - 6;
    const button = state.playedWith === 'fingers' ? barButton(state.screen) : null;
    if (button) {
      const width = this.font.measure(button);
      this.text(button, right, textY, { color: BAR_TEXT, align: 'right' });
      this.targets.push({ target: { kind: 'back' }, x: right - width, y: 0, width, height: BAR_HEIGHT });
      right -= width + 10;
    }
    const told = [state.playerName, state.muted ? 'SOUND OFF' : null].filter(Boolean).join('  ');
    if (told) {
      this.text(told, right, textY, { color: BAR_MUTED, align: 'right' });
    }
  }

  private helpBar(hint: string): void {
    const ctx = this.ctx;
    const top = SCREEN_HEIGHT - BAR_HEIGHT;
    ctx.fillStyle = FRAME;
    ctx.fillRect(0, top - 1, SCREEN_WIDTH, 1);
    ctx.fillStyle = BAR;
    ctx.fillRect(0, top, SCREEN_WIDTH, BAR_HEIGHT);
    this.text(hint, SCREEN_WIDTH / 2, top + Math.floor((BAR_HEIGHT - this.font.capHeight) / 2), {
      color: BAR_TEXT,
      align: 'center',
    });
  }

  // --- The playfield ---------------------------------------------------------

  private playfield(state: SceneState): void {
    const game = state.game;
    if (!game) {
      return;
    }
    this.window(HOLD_BOX);
    this.heading('HOLD', HOLD_BOX);
    const shown = piecesShown(state.screen);
    if (game.held && shown) {
      const shake =
        state.holdRefusedAtMs === null ? 0 : holdShakeOffset(state.effectsMs - state.holdRefusedAtMs);
      this.previewPiece(game.held, HOLD_BOX.x + shake, HOLD_BOX.y + 18, HOLD_BOX.width, 18, !game.canHold);
    }

    this.stats(game, state);
    this.callout(state, game);

    this.window(NEXT_BOX);
    this.heading('NEXT', NEXT_BOX);
    if (shown) {
      game.preview.forEach((kind, i) => {
        this.previewPiece(kind, NEXT_BOX.x, NEXT_BOX.y + 18 + i * 21, NEXT_BOX.width, 18, false);
      });
    }

    this.window(BEST_BOX);
    this.heading(state.tableTitle === 'LEADERBOARD' ? 'TOP SCORE' : 'BEST', BEST_BOX);
    this.text(
      formatScore(bestShown(state.screen, state.best, game.scoreCounts ? game.score : 0)),
      BEST_BOX.x + BEST_BOX.width - 6,
      BEST_BOX.y + 21,
      {
        color: INK,
        align: 'right',
      },
    );

    this.well(state, game);
  }

  private stats(game: Game, state: SceneState): void {
    const box = STATS_BOX;
    this.window(box);
    const left = box.x + 6;
    const right = box.x + box.width - 6;
    // A game with an end to reach has no score until it gets there: its height stands there instead.
    const height = game.rules.goalLines === null ? null : String(game.height);
    this.heading(height === null ? 'SCORE' : 'HEIGHT', box);
    this.text(height ?? formatScore(game.score), right, box.y + 18, { color: INK, align: 'right' });
    this.divider(box, box.y + 31);
    // While a new level is announced its row flashes: the speed has just gone up.
    const banner = state.banner?.kind === 'level' ? state.banner : null;
    const sinceLevelUp = banner ? state.effectsMs - banner.atMs : Infinity;
    const levelLit = !!banner && sinceLevelUp < banner.durationMs && Math.floor(sinceLevelUp / 150) % 2 === 0;
    if (levelLit) {
      this.ctx.fillStyle = GOLD_WASH;
      this.ctx.fillRect(box.x + 3, box.y + 33, box.width - 6, 12);
    }
    this.text('LEVEL', left, box.y + 35, { color: levelLit ? RED : INK_SOFT });
    this.text(String(game.level), right, box.y + 35, { color: levelLit ? RED : INK, align: 'right' });
    // LINES shows the count the next level comes at, so the player can see how close it is, or how many are left to win.
    this.text('LINES', left, box.y + 46, { color: INK_SOFT });
    const next = game.rules.nextLevelAt(game.startLevel, game.lines);
    const goal = next === null ? '' : `/${next}`;
    this.text(goal, right, box.y + 46, { color: INK_SOFT, align: 'right' });
    this.text(String(game.linesShown), right - this.font.measure(goal) - 1, box.y + 46, {
      color: INK,
      align: 'right',
    });
  }

  private callout(state: SceneState, game: Game): void {
    const box = CALLOUT_BOX;
    const callout = state.callout;
    if (!callout || state.effectsMs - callout.atMs > CALLOUT_MS) {
      // Between callouts the panel keeps time.
      this.window(box);
      this.heading('TIME', box);
      this.text(formatTime(game.elapsedMs), box.x + box.width - 6, box.y + 18, {
        color: INK,
        align: 'right',
      });
      this.divider(box, box.y + 31);
      this.text('PIECES', box.x + 6, box.y + 35, { color: INK_SOFT });
      this.text(String(game.piecesPlaced), box.x + box.width - 6, box.y + 35, { color: INK, align: 'right' });
      return;
    }
    this.window(box, CREAM_LIT);
    if (isBlinkedOut(state.effectsMs - callout.atMs)) {
      return;
    }
    const centre = box.x + box.width / 2;
    const dividerY = box.y + 44;
    // The words sit in the middle of the space above the points.
    const lines = callout.lines.slice(0, 4);
    const step = this.font.capHeight + 2;
    const top = box.y + 1 + Math.floor((dividerY - box.y - 1 - (lines.length * step - 2)) / 2);
    lines.forEach((line, i) => {
      this.text(line, centre, top + i * step, { color: i === 0 ? RED : INK, align: 'center' });
    });
    if (callout.points > 0) {
      this.divider(box, dividerY);
      this.text(`+${formatScore(callout.points)}`, centre, dividerY + 3, { color: INK, align: 'center' });
    }
  }

  private well(state: SceneState, game: Game): void {
    const ctx = this.ctx;
    const screen = state.screen;
    const bump = state.trail && state.effectsMs - state.trail.atMs < DROP_BUMP_MS ? 1 : 0;
    this.window({ ...WELL_FRAME, y: WELL_FRAME.y + bump });
    const fieldY = FIELD_Y + bump;

    ctx.fillStyle = state.white ? CREAM_LIT : WELL;
    ctx.fillRect(FIELD_X, fieldY, FIELD_WIDTH, FIELD_HEIGHT);

    if (!piecesShown(screen)) {
      return;
    }

    // A dot at every cell corner: enough of a grid to line up by, quiet enough to ignore.
    ctx.fillStyle = state.white ? CREAM_LIT : WELL_GRID;
    for (let x = 1; x < BOARD_WIDTH; x += 1) {
      for (let y = 1; y < VISIBLE_ROWS; y += 1) {
        ctx.fillRect(FIELD_X + x * CELL - 1, fieldY + y * CELL - 1, 2, 2);
      }
    }

    const curtainRows = game.won ? 0 : this.curtainRows(screen);
    const clearing = game.phase === 'clearing' ? new Set(game.clearingRows) : null;
    const clearElapsedMs = game.clearDelayMs - game.clearTimerMs;
    const clearProgress = Math.min(1, clearElapsedMs / WIPE_MS);
    const flashed = game.rules.clearLook === 'flash' ? flashingRows(clearElapsedMs) : null;

    for (let y = topRowShown(screen); y < BUFFER_ROWS + VISIBLE_ROWS; y += 1) {
      const greyed = BUFFER_ROWS + VISIBLE_ROWS - y <= curtainRows;
      for (let x = 0; x < BOARD_WIDTH; x += 1) {
        const cell: CellValue = game.board.get(x, y);
        if (!cell) {
          continue;
        }
        const px = FIELD_X + x * CELL;
        const py = fieldY + rowOffset(y)!;
        if (clearing?.has(y) && flashed !== 'blocks') {
          if (flashed === 'solid') {
            this.block(px, py, BLOCK_TONES[cell], 'flash');
          } else if (flashed === null) {
            this.clearingCell(px, py, x, clearProgress, state.nowMs);
          }
          continue;
        }
        const flashing =
          state.flash &&
          state.effectsMs - state.flash.atMs < LOCK_FLASH_MS &&
          state.flash.cells.some(([fx, fy]) => fx === x && fy === y);
        this.block(px, py, BLOCK_TONES[greyed ? 'G' : cell], flashing ? 'flash' : 'normal');
      }
    }

    this.dropTrail(state, fieldY);

    const piece = game.piece;
    const live = screen.kind === 'playing' || screen.kind === 'ready';
    if (piece && live) {
      const ghostY = game.ghostY();
      if (ghostY !== null && ghostY !== piece.y) {
        for (const [x, y] of pieceCells({ ...piece, y: ghostY })) {
          const offset = rowOffset(y);
          if (offset !== null) {
            this.ghost(FIELD_X + x * CELL, fieldY + offset, BLOCK_TONES[piece.kind]);
          }
        }
      }
      const shade = lockShade(game.lockProgress);
      for (const [x, y] of pieceCells(piece)) {
        const offset = rowOffset(y);
        if (offset !== null) {
          this.block(FIELD_X + x * CELL, fieldY + offset, BLOCK_TONES[piece.kind], 'normal');
          if (shade > 0) {
            ctx.fillStyle = WELL;
            ctx.globalAlpha = shade;
            ctx.fillRect(FIELD_X + x * CELL, fieldY + offset, CELL, CELL);
            ctx.globalAlpha = 1;
          }
        }
      }
    }

    if (live && state.banner) {
      this.banner(state.banner, state.effectsMs, fieldY);
    }

    if (screen.kind === 'ready') {
      const word = screen.elapsedMs < READY_MS ? 'READY' : 'GO!';
      if (screen.elapsedMs < READY_MS + GO_MS) {
        this.text(word, FIELD_X + FIELD_WIDTH / 2, fieldY + 56, { ...TITLE_TEXT, align: 'center', scale: 2 });
      }
    }
    if (screen.kind === 'toppingOut' && screen.elapsedMs > VISIBLE_ROWS * CURTAIN_ROW_MS) {
      this.text('GAME', FIELD_X + FIELD_WIDTH / 2, fieldY + 52, { ...TITLE_TEXT, align: 'center', scale: 2 });
      this.text('OVER', FIELD_X + FIELD_WIDTH / 2, fieldY + 76, { ...TITLE_TEXT, align: 'center', scale: 2 });
    }
  }

  /** A big moment across the middle of the well: lettering only, so the stack shows through around it. */
  private banner(banner: ShownBanner, effectsMs: number, fieldY: number): void {
    const age = effectsMs - banner.atMs;
    if (age >= banner.durationMs || isBlinkedOut(age)) {
      return;
    }
    const font = this.font;
    const centre = FIELD_X + FIELD_WIDTH / 2;
    const small = font.capHeight;
    // Big lines are lettered at twice size when they fit inside the well with a pixel to spare.
    const scaleFor = (line: string) => (font.measure(line, 2) + 4 <= FIELD_WIDTH - 2 ? 2 : 1);
    const parts: { text: string; height: number; big: boolean; style: TextStyle }[] = [];
    for (const header of banner.headers) {
      parts.push({ text: header, height: small, big: false, style: { color: GOLD, outline: FRAME } });
    }
    for (const line of banner.lines) {
      const scale = scaleFor(line);
      parts.push({ text: line, height: scale * small, big: true, style: { ...TITLE_TEXT, scale } });
    }
    if (banner.footer) {
      parts.push({
        text: banner.footer,
        height: small,
        big: false,
        style: { color: CREAM_LIT, outline: FRAME },
      });
    }
    // Room between big lines for their outline and depth, as GAME OVER has.
    const gapAfter = (i: number) => (parts[i]!.big && parts[i + 1]?.big ? 8 : 5);
    const height = parts.reduce(
      (sum, part, i) => sum + part.height + (i < parts.length - 1 ? gapAfter(i) : 0),
      0,
    );
    // Rises into place as it arrives.
    const rise = Math.max(0, 4 - Math.floor(age / 40));
    let y = fieldY + Math.round(FIELD_HEIGHT * 0.42 - height / 2) + rise;
    parts.forEach((part, i) => {
      this.text(part.text, centre, y, { ...part.style, align: 'center' });
      y += part.height + gapAfter(i);
    });
  }

  private curtainRows(screen: Screen): number {
    if (screen.kind === 'toppingOut') {
      return Math.min(CURTAIN_ALL_ROWS, Math.floor(screen.elapsedMs / CURTAIN_ROW_MS));
    }
    return screen.kind === 'nameEntry' || screen.kind === 'results' ? CURTAIN_ALL_ROWS : 0;
  }

  /** A cleared row wipes out from the middle, flashing as it goes. */
  private clearingCell(px: number, py: number, column: number, progress: number, nowMs: number): void {
    const distance = Math.abs(column + 0.5 - BOARD_WIDTH / 2);
    if (distance < progress * (BOARD_WIDTH / 2 + 1)) {
      return;
    }
    const ctx = this.ctx;
    ctx.fillStyle = Math.floor(nowMs / 50) % 2 === 0 ? CREAM_LIT : CREAM;
    ctx.fillRect(px, py, CELL, CELL);
  }

  private dropTrail(state: SceneState, fieldY: number): void {
    const trail = state.trail;
    if (!trail) {
      return;
    }
    const age = state.effectsMs - trail.atMs;
    if (age >= DROP_TRAIL_MS) {
      return;
    }
    const ctx = this.ctx;
    const tones = BLOCK_TONES[trail.kind];
    // The streak shortens from the top as it fades.
    const fade = age / DROP_TRAIL_MS;
    for (const column of trail.columns) {
      const top = column.fromY + (column.toY - column.fromY) * fade;
      const fromRow = Math.max(top, BUFFER_ROWS) - BUFFER_ROWS;
      const toRow = column.toY - BUFFER_ROWS;
      if (toRow <= fromRow) {
        continue;
      }
      const y0 = fieldY + Math.round(fromRow * CELL);
      const y1 = fieldY + toRow * CELL;
      ctx.fillStyle = tones.dark;
      ctx.fillRect(FIELD_X + column.x * CELL + 2, y0, CELL - 4, y1 - y0);
      ctx.fillStyle = tones.base;
      ctx.fillRect(FIELD_X + column.x * CELL + 3, y0, CELL - 6, y1 - y0);
    }
  }

  // --- Pieces ----------------------------------------------------------------

  /** One 8x8 block: lit top-left edge, shaded bottom-right edge, a glint in the corner. */
  private block(px: number, py: number, tones: BlockTones, mode: 'normal' | 'flash' | 'dim'): void {
    const ctx = this.ctx;
    if (mode === 'flash') {
      ctx.fillStyle = CREAM_LIT;
      ctx.fillRect(px, py, CELL, CELL);
      return;
    }
    const t = mode === 'dim' ? BLOCK_TONES.G : tones;
    ctx.fillStyle = t.base;
    ctx.fillRect(px, py, CELL, CELL);
    ctx.fillStyle = t.light;
    ctx.fillRect(px, py, CELL - 1, 1);
    ctx.fillRect(px, py + 1, 1, CELL - 2);
    ctx.fillStyle = t.dark;
    ctx.fillRect(px, py + CELL - 1, CELL, 1);
    ctx.fillRect(px + CELL - 1, py, 1, CELL - 1);
    ctx.fillStyle = CREAM_LIT;
    ctx.fillRect(px + 1, py + 1, 2, 1);
    ctx.fillRect(px + 1, py + 2, 1, 1);
  }

  /** Where the piece will land: its outline, in its own colour. */
  private ghost(px: number, py: number, tones: BlockTones): void {
    const ctx = this.ctx;
    ctx.fillStyle = tones.dark;
    ctx.fillRect(px + 1, py + 1, CELL - 2, CELL - 2);
    ctx.fillStyle = tones.base;
    ctx.fillRect(px, py, CELL, 1);
    ctx.fillRect(px, py + CELL - 1, CELL, 1);
    ctx.fillRect(px, py + 1, 1, CELL - 2);
    ctx.fillRect(px + CELL - 1, py + 1, 1, CELL - 2);
    ctx.fillStyle = WELL;
    ctx.fillRect(px + 2, py + 2, CELL - 4, CELL - 4);
  }

  /** A piece centred in a slot of a side window, as it looks when it spawns. */
  private previewPiece(
    kind: PieceKind,
    x: number,
    y: number,
    width: number,
    height: number,
    dim: boolean,
  ): void {
    const cells = shapeOf(kind, 0);
    const xs = cells.map(([cx]) => cx);
    const ys = cells.map(([, cy]) => cy);
    const minX = Math.min(...xs);
    const minY = Math.min(...ys);
    const w = (Math.max(...xs) - minX + 1) * CELL;
    const h = (Math.max(...ys) - minY + 1) * CELL;
    const left = x + Math.floor((width - w) / 2);
    const top = y + Math.floor((height - h) / 2);
    for (const [cx, cy] of cells) {
      this.block(
        left + (cx - minX) * CELL,
        top + (cy - minY) * CELL,
        BLOCK_TONES[kind],
        dim ? 'dim' : 'normal',
      );
    }
  }

  // --- Menus and windows -----------------------------------------------------

  private pauseMenu(cursor: number): void {
    const box = { x: FIELD_X + 6, y: 70, width: FIELD_WIDTH - 12, height: 62 };
    this.window(box);
    this.text('PAUSED', box.x + box.width / 2, box.y + 6, { color: RED, align: 'center' });
    this.divider(box, box.y + 19);
    this.menu(
      PAUSE_ITEMS.map((label) => ({ label })),
      cursor,
      box.x + 12,
      box.y + 24,
      12,
    );
  }

  private nameEntry(state: SceneState, name: string): void {
    // Spelt with a pad, the box is two rows taller and the field three lower, for
    // an arrow over the letter and one under it with three clear rows round each.
    // For fingers it has its two buttons under a line, as the results do.
    const pad = state.playedWith === 'pad';
    const fingers = state.playedWith === 'fingers';
    const box = {
      x: 40,
      y: pad ? 53 : fingers ? 44 : 54,
      width: SCREEN_WIDTH - 80,
      height: pad ? 86 : fingers ? 104 : 84,
    };
    this.shade();
    this.window(box);
    const centre = box.x + box.width / 2;
    this.text('NEW HIGH SCORE!', centre, box.y + 7, { color: RED, align: 'center' });
    this.text(formatScore(state.game?.score ?? 0), centre, box.y + 21, { color: INK, align: 'center' });
    this.divider(box, box.y + 35);
    this.text('ENTER YOUR NAME', centre, box.y + 40, { color: INK_SOFT, align: 'center' });

    const field = {
      x: centre - NAME_FIELD_WIDTH / 2,
      y: box.y + (pad ? 57 : 54),
      width: NAME_FIELD_WIDTH,
      height: 18,
    };
    this.window(field, CREAM_LIT);
    const blinkOn = Math.floor(state.nowMs / 400) % 2 === 0;
    if (fingers) {
      this.targets.push({ target: { kind: 'name' }, ...field });
      this.divider(box, box.y + box.height - 23);
      const y = box.y + box.height - 16;
      for (const [kind, label, x] of [
        ['save', 'SAVE', box.x + 34],
        ['skip', 'SKIP', box.x + box.width - 34],
      ] as const) {
        this.text(label, x, y, { color: INK, align: 'center' });
        this.targets.push({ target: { kind }, x: x - 24, y: y - 5, width: 48, height: 18 });
      }
    }
    if (pad) {
      // Spelt with the d-pad: the letter UP and DOWN turn has an arrow over it and under it, blinking as a caret does.
      const { textX, letterX, letterWidth } = spellLine(
        centre,
        this.font.measure(name),
        this.font.measure(name.slice(-1)),
      );
      this.text(name, textX, field.y + 5, { color: INK });
      if (blinkOn) {
        const middle = letterX + Math.floor(letterWidth / 2);
        // Clear of the field's frame above, and of its two-row shadow below.
        this.spellArrow(middle, field.y - 6, -1);
        this.spellArrow(middle, field.y + field.height + 6, 1);
      }
      return;
    }
    const { textX, caretX } = nameLine(centre, this.font.measure(name));
    this.text(name, textX, field.y + 5, { color: INK });
    if (blinkOn) {
      this.ctx.fillStyle = INK;
      this.ctx.fillRect(caretX, field.y + 4, 1, this.font.capHeight + 1);
    }
  }

  /** A solid arrow five pixels by three, its point at (`x`, `tipY`), facing up (`-1`) or down (`1`). */
  private spellArrow(x: number, tipY: number, facing: -1 | 1): void {
    const ctx = this.ctx;
    ctx.fillStyle = INK;
    [1, 3, 5].forEach((width, step) => ctx.fillRect(x - (width - 1) / 2, tipY - facing * step, width, 1));
  }

  /** A great score's rocket: it smokes on its pad under the stars, lights its engine and goes. */
  private rocketShow(size: RocketSize, elapsedMs: number): void {
    const ctx = this.ctx;
    ctx.fillStyle = WELL;
    ctx.fillRect(0, 0, SCREEN_WIDTH, SCREEN_HEIGHT);
    for (let i = 0; i < STARS; i += 1) {
      ctx.fillStyle = i % 4 === 0 ? CREAM_LIT : BAR_MUTED;
      ctx.fillRect((i * 97 + 13) % SCREEN_WIDTH, BAR_HEIGHT + 4 + ((i * 53) % (PAD_Y - 50)), 1, 1);
    }

    const picture = ROCKETS[size];
    const width = picture[0]!.length;
    const left = Math.floor((SCREEN_WIDTH - width) / 2);
    const top = PAD_Y - picture.length - climbAt(elapsedMs);
    this.launchTower(left - 13, picture.length + 5);

    if (elapsedMs >= ENGINE_MS) {
      // The flame flickers between two lengths, a hot heart in a red coat.
      const long = Math.floor(elapsedMs / 60) % 2 === 0 ? 3 : 0;
      const middle = left + Math.floor(width / 2);
      const base = top + picture.length;
      [
        { tone: RED, half: size + 2, length: 7 + size * 4 + long },
        { tone: GOLD, half: size + 1, length: 4 + size * 3 + long },
        { tone: CREAM_LIT, half: size, length: 2 + size * 2 },
      ].forEach(({ tone, half, length }) => {
        ctx.fillStyle = tone;
        for (let y = 0; y < length; y += 1) {
          const reach = Math.round(half * (1 - y / length));
          ctx.fillRect(middle - reach, base + y, reach * 2 + 1, 1);
        }
      });
    }
    picture.forEach((row, y) => {
      [...row].forEach((letter, x) => {
        const colour = ROCKET_COLOURS[letter];
        if (colour) {
          ctx.fillStyle = colour;
          ctx.fillRect(left + x, top + y, 1, 1);
        }
      });
    });

    // The ground is in front of the flame, and the smoke in front of it all.
    ctx.fillStyle = BLOCK_TONES.G.base;
    ctx.fillRect(SCREEN_WIDTH / 2 - 34, PAD_Y, 68, 4);
    ctx.fillStyle = BLOCK_TONES.G.dark;
    ctx.fillRect(SCREEN_WIDTH / 2 - 34, PAD_Y + 4, 68, 3);
    ctx.fillStyle = BACKDROP_BAND;
    ctx.fillRect(0, PAD_Y + 7, SCREEN_WIDTH, SCREEN_HEIGHT - PAD_Y - 7);
    ctx.fillStyle = BACKDROP;
    ctx.fillRect(0, PAD_Y + 9, SCREEN_WIDTH, SCREEN_HEIGHT - PAD_Y - 9);
    for (const { x, y, radius, tone } of smokePuffs(elapsedMs)) {
      this.disc(SCREEN_WIDTH / 2 + x, PAD_Y + 3 + y, radius, [CREAM_DIM, CREAM, CREAM_LIT][tone]!);
    }
  }

  /** The tower beside a rocket: two posts and the cross-pieces between them. */
  private launchTower(x: number, height: number): void {
    const ctx = this.ctx;
    ctx.fillStyle = BLOCK_TONES.G.dark;
    ctx.fillRect(x, PAD_Y - height, 1, height);
    ctx.fillRect(x + 8, PAD_Y - height, 1, height);
    for (let y = 0; y < height; y += 1) {
      const across = y % 16;
      ctx.fillRect(x + (across < 8 ? across : 16 - across), PAD_Y - 1 - y, 1, 1);
    }
    ctx.fillRect(x, PAD_Y - height, 13, 1);
  }

  private disc(x: number, y: number, radius: number, colour: string): void {
    this.ctx.fillStyle = colour;
    for (let row = -radius; row <= radius; row += 1) {
      const half = Math.round(Math.sqrt(radius * radius - row * row));
      this.ctx.fillRect(Math.round(x) - half, Math.round(y) + row, half * 2 + 1, 1);
    }
  }

  /** A game won: what it cleared is counted up, one kind at a time, and the drops last. */
  private tally(state: SceneState, elapsedMs: number): void {
    const game = state.game;
    if (!game) {
      return;
    }
    this.shade();
    this.window(RESULTS_BOX);
    const box = RESULTS_BOX;
    this.text('CLEAR!', box.x + box.width / 2, box.y + 6, { ...TITLE_TEXT, align: 'center', scale: 2 });

    const right = box.x + box.width - 24;
    const { rows, total } = tallyAt(game, elapsedMs);
    rows.forEach((row, i) => {
      const y = box.y + 38 + i * 17;
      this.text(row.label, box.x + 24, y, { color: INK_SOFT });
      if (row.count !== null && row.each !== null) {
        this.text(`${row.count} x ${formatScore(row.each)}`, box.x + 128, y, { color: INK, align: 'right' });
      }
      this.text(formatScore(row.points), right, y, { color: INK, align: 'right' });
    });
    this.divider(box, box.y + box.height - 35);
    this.text('SCORE', box.x + 24, box.y + box.height - 25, { color: RED });
    this.text(formatScore(total), right, box.y + box.height - 25, { color: INK, align: 'right' });
  }

  private results(state: SceneState, cursor: number): void {
    const game = state.game;
    const box = RESULTS_BOX;
    this.shade();
    this.window(box);
    const centre = box.x + box.width / 2;
    this.text(game?.won ? 'CLEAR!' : 'GAME OVER', centre, box.y + 6, {
      ...TITLE_TEXT,
      align: 'center',
      scale: 2,
    });

    const left = box.x + 10;
    const right = box.x + box.width - 10;
    if (game) {
      const stats = resultStats(game);
      stats.forEach(([label, value], i) => {
        const x = box.x + Math.round((box.width * (2 * i + 1)) / 6);
        this.text(label, x, box.y + 29, { color: INK_SOFT, align: 'center' });
        this.text(value, x, box.y + 40, { color: INK, align: 'center' });
      });
    }
    this.divider(box, box.y + 54);

    this.text(state.tableTitle, centre, box.y + 59, { color: RED, align: 'center' });
    const rows = tableRows(state.table, state.highlight, RESULT_ROWS);
    if (rows.length === 0) {
      this.text('NO SCORES YET', centre, box.y + 86, { color: INK_SOFT, align: 'center' });
    }
    rows.forEach(({ entry, rank, mine }, i) => {
      const y = box.y + 73 + i * 11;
      if (mine) {
        this.ctx.fillStyle = Math.floor(state.nowMs / 300) % 2 === 0 ? GOLD : CREAM_DIM;
        this.ctx.fillRect(box.x + 4, y - 2, box.width - 8, 11);
      }
      this.text(`${rank}`, left + 8, y, { color: INK_SOFT, align: 'right' });
      this.text(entry.name, left + 16, y, { color: INK });
      this.text(formatScore(entry.score), right, y, { color: INK, align: 'right' });
    });

    this.divider(box, box.y + box.height - 21);
    const itemY = box.y + box.height - 15;
    RESULT_ITEMS.forEach((item, i) => {
      const x = i === 0 ? box.x + 24 : box.x + box.width - 70;
      this.text(item, x, itemY, { color: INK });
      const width = this.font.measure(item);
      this.targets.push({
        target: { kind: 'item', index: i },
        x: x - 8,
        y: itemY - 4,
        width: width + 12,
        height: 16,
      });
      if (i === cursor) {
        this.cursor(x - 7, itemY + 1);
      }
    });
  }

  private titleScreen(state: SceneState): void {
    this.fallingDecor(state.nowMs);

    const centre = SCREEN_WIDTH / 2;
    this.text('PALLET', centre, 26, { ...TITLE_TEXT, align: 'center', scale: 3 });
    this.text('BLOCKS', centre, 56, { ...TITLE_TEXT, align: 'center', scale: 3 });

    const tableBox = { x: 125, y: 94, width: 110, height: 92 };
    const menuHeight = 14 + state.titleItems.length * 13;
    const menuBox = {
      x: 17,
      y: tableBox.y + Math.floor((tableBox.height - menuHeight) / 2),
      width: 102,
      height: menuHeight,
    };
    this.window(menuBox);
    const cursor = state.screen.kind === 'title' ? state.screen.cursor : 0;
    this.menu(state.titleItems, cursor, menuBox.x + 12, menuBox.y + 8, 13);

    this.window(tableBox);
    this.heading(state.tableTitle, tableBox);
    const rows = tableRows(state.table, -1, TITLE_ROWS);
    if (rows.length === 0) {
      this.text('NO SCORES YET', tableBox.x + tableBox.width / 2, tableBox.y + 40, {
        color: INK_SOFT,
        align: 'center',
      });
    }
    rows.forEach(({ entry, rank }, i) => {
      const y = tableBox.y + 19 + i * 12;
      const score = formatScore(entry.score);
      const columns = titleRowColumns(tableBox, this.font.measure(score));
      this.text(`${rank}`, columns.rankRight, y, { color: INK_SOFT, align: 'right' });
      this.text(
        fitName(entry.name, columns.nameWidth, (text) => this.font.measure(text)),
        columns.nameX,
        y,
        {
          color: INK,
        },
      );
      this.text(score, columns.scoreRight, y, { color: INK, align: 'right' });
    });
  }

  /** The levels, in two rows of five, and the heights in two of three, over the best scores of what is chosen. */
  private levelsScreen(state: SceneState, screen: Extract<Screen, { kind: 'levels' }>): void {
    this.fallingDecor(state.nowMs);
    const centre = SCREEN_WIDTH / 2;
    this.text(screen.type, centre, 24, { ...TITLE_TEXT, align: 'center', scale: 2 });

    const blinkOn = Math.floor(state.nowMs / 300) % 2 === 0;
    const { levels, heights } = gridBoxes(screen.height !== null);
    this.grid('level', levels, GRID_COLUMNS, GRID_LEVELS, screen.level, screen.on !== 'level' || blinkOn);
    if (heights && screen.height !== null) {
      const lit = screen.on !== 'height' || blinkOn;
      this.grid('height', heights, HEIGHT_COLUMNS, GRID_HEIGHTS, screen.height, lit);
    }

    this.window(TOP_BOX);
    this.heading('TOP SCORES', TOP_BOX);
    const rows = tableRows(state.table, -1, TOP_SIZE);
    if (rows.length === 0) {
      this.text('NO SCORES YET', centre, TOP_BOX.y + 31, { color: INK_SOFT, align: 'center' });
    }
    rows.forEach(({ entry, rank }, i) => {
      const y = TOP_BOX.y + 19 + i * 12;
      this.text(`${rank}`, TOP_BOX.x + 16, y, { color: INK_SOFT, align: 'right' });
      this.text(entry.name, TOP_BOX.x + 22, y, { color: INK });
      this.text(formatScore(entry.score), TOP_BOX.x + TOP_BOX.width - 8, y, { color: INK, align: 'right' });
    });
  }

  /** A window of numbers from 0 to choose from. The one chosen blinks while the keys are on this grid. */
  private grid(
    on: 'level' | 'height',
    box: Rect,
    columns: number,
    count: number,
    chosen: number,
    lit: boolean,
  ): void {
    this.window(box);
    this.heading(on.toUpperCase(), box);
    const ctx = this.ctx;
    for (let at = 0; at < count; at += 1) {
      const cell = gridCell(box, columns, at);
      this.targets.push({ target: { kind: 'grid', on, at }, ...cell });
      ctx.fillStyle = FRAME;
      ctx.fillRect(cell.x, cell.y, cell.width, cell.height);
      ctx.fillStyle = at === chosen ? (lit ? GOLD : GOLD_WASH) : CREAM;
      ctx.fillRect(cell.x + 1, cell.y + 1, cell.width - 2, cell.height - 2);
      this.text(String(at), cell.x + cell.width / 2, cell.y + (cell.height - this.font.capHeight) / 2, {
        color: INK,
        align: 'center',
      });
    }
  }

  /** Pieces drifting down behind the title, in the backdrop's own blues. */
  private fallingDecor(nowMs: number): void {
    const kinds: PieceKind[] = ['T', 'I', 'S', 'L', 'O', 'Z', 'J', 'T'];
    const span = SCREEN_HEIGHT + 48;
    kinds.forEach((kind, i) => {
      const x = 4 + ((i * 37) % (SCREEN_WIDTH - 32));
      const speed = 0.012 + (i % 3) * 0.004;
      const y = Math.floor(((nowMs * speed + i * 61) % span) - 32);
      const rotation = (i % 4) as 0 | 1 | 2 | 3;
      for (const [cx, cy] of shapeOf(kind, rotation)) {
        const px = x + cx * CELL;
        const py = y + cy * CELL;
        this.ctx.fillStyle = TITLE_DEPTH;
        this.ctx.fillRect(px, py, CELL, CELL);
        this.ctx.fillStyle = BACKDROP;
        this.ctx.fillRect(px + 1, py + 1, CELL - 2, CELL - 2);
      }
    });
  }

  private menu(items: readonly MenuItem[], cursor: number, x: number, y: number, step: number): void {
    items.forEach((item, i) => {
      this.targets.push({
        target: { kind: 'item', index: i },
        x: x - 8,
        y: y + i * step - 3,
        width: 84,
        height: step,
      });
      this.text(item.label, x, y + i * step, { color: INK });
      if (item.value) {
        this.text(item.value, x + MENU_VALUE_X, y + i * step, { color: INK });
      }
      if (i === cursor) {
        this.cursor(x - 7, y + i * step + 1);
      }
    });
  }

  /** The menu cursor: a solid right-pointing triangle, three pixels by five, drawn rather than typed. */
  private cursor(x: number, y: number): void {
    const ctx = this.ctx;
    ctx.fillStyle = INK;
    [1, 2, 3, 2, 1].forEach((width, row) => ctx.fillRect(x, y + row, width, 1));
  }

  /** A window: a one-pixel frame with its corner pixels left clear, over a cream fill. */
  private window(rect: Rect, fill = CREAM): void {
    const ctx = this.ctx;
    const { x, y, width, height } = rect;
    ctx.fillStyle = SHADOW;
    ctx.fillRect(x + 2, y + height, width - 2, 2);
    ctx.fillRect(x + width, y + 2, 2, height - 2);
    ctx.fillStyle = fill;
    ctx.fillRect(x + 1, y + 1, width - 2, height - 2);
    ctx.fillStyle = FRAME;
    ctx.fillRect(x + 1, y, width - 2, 1);
    ctx.fillRect(x + 1, y + height - 1, width - 2, 1);
    ctx.fillRect(x, y + 1, 1, height - 2);
    ctx.fillRect(x + width - 1, y + 1, 1, height - 2);
  }

  private heading(label: string, box: Rect): void {
    this.text(label, box.x + 6, box.y + 5, { color: RED });
  }

  private divider(box: Rect, y: number): void {
    this.ctx.fillStyle = CREAM_DIM;
    this.ctx.fillRect(box.x + 4, y, box.width - 8, 1);
  }

  /** Darkens everything drawn so far, for a window that sits over the game. */
  private shade(): void {
    this.ctx.fillStyle = 'rgba(11, 18, 32, 0.6)';
    this.ctx.fillRect(0, BAR_HEIGHT + 1, SCREEN_WIDTH, SCREEN_HEIGHT - BAR_HEIGHT * 2 - 2);
  }

  private text(text: string, x: number, y: number, style: TextStyle): void {
    this.font.draw(this.ctx, text, x, y, style);
  }
}

/** Whether something that has been up `ageMs` is in the dark half of its arrival blink. */
function isBlinkedOut(ageMs: number): boolean {
  return ageMs < ARRIVAL_BLINK_MS && Math.floor(ageMs / 60) % 2 === 1;
}

/** Scores with thin separators, as the handheld games print money. */
export function formatScore(score: number): string {
  return Math.floor(score)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

/** The title screen's help bar takes turns: the menu keys, then the game's. */
const TITLE_HINTS = [
  'ENTER SELECT   ARROWS CHOOSE   M SOUND',
  'LEFT RIGHT MOVE   DOWN SOFT DROP',
  'Z X UP TURN   SPACE HARD DROP',
  'C SHIFT HOLD   P ESC PAUSE',
] as const;
/**
 * The same, played by a host's touch pad, in the names of its buttons: the
 * d-pad is the arrows, OK is Space, BACK is Esc. The pad's HOLD button says
 * what it does on its face, so the bar spends no room on it.
 */
const TOUCH_TITLE_HINTS = [
  'OK SELECT   D-PAD CHOOSE',
  'LEFT RIGHT MOVE   DOWN SOFT DROP',
  'UP TURN   OK HARD DROP   BACK PAUSE',
] as const;
/** And played with fingers on the screen itself. */
const FINGERS_TITLE_HINTS = [
  'TAP TO CHOOSE',
  'SLIDE TO MOVE',
  'TAP TO TURN',
  'FLICK DOWN TO DROP',
  'SWIPE UP TO HOLD',
] as const;
const TITLE_HINT_MS = 2600;
export const FOCUS_HINT = 'CLICK HERE TO PLAY';
export const TOUCH_FOCUS_HINT = 'TAP HERE TO PLAY';

/** The least room between a name and its score in a table row. */
const NAME_SCORE_GAP = 4;

/** The name entry box: room for the widest name (ten Ws, 79px) and its caret, with space either side. */
export const NAME_FIELD_WIDTH = 98;
/** Room between the last letter of a name and the caret. */
const CARET_GAP = 2;

/**
 * Where a name being typed and its caret go. The two are centred together, so
 * a long name keeps as much room after the caret as before its first letter.
 */
export function nameLine(centre: number, textWidth: number): { textX: number; caretX: number } {
  const gap = textWidth > 0 ? CARET_GAP : 0;
  const textX = Math.floor(centre - (textWidth + gap + 1) / 2);
  return { textX, caretX: textX + textWidth + gap };
}

/** Where a letter that is not there yet stands: as wide as an A, so the arrows over it do not jump when it comes. */
const EMPTY_LETTER_WIDTH = 5;

/**
 * Where a name being spelt with the d-pad goes, and the letter UP and DOWN
 * turn: its last, or the place for its first when it has none. The name is
 * centred on its own, as a name with no caret is.
 */
export function spellLine(
  centre: number,
  textWidth: number,
  lastLetterWidth: number,
): { textX: number; letterX: number; letterWidth: number } {
  if (textWidth === 0) {
    const letterX = Math.floor(centre - EMPTY_LETTER_WIDTH / 2);
    return { textX: letterX, letterX, letterWidth: EMPTY_LETTER_WIDTH };
  }
  const textX = Math.floor(centre - textWidth / 2);
  return { textX, letterX: textX + textWidth - lastLetterWidth, letterWidth: lastLetterWidth };
}

/** A name cut short, with a dot to say so, when it would run into its score. */
export function fitName(name: string, maxWidth: number, measure: (text: string) => number): string {
  if (measure(name) <= maxWidth) {
    return name;
  }
  for (let length = name.length - 1; length > 0; length -= 1) {
    const cut = `${name.slice(0, length).trimEnd()}.`;
    if (measure(cut) <= maxWidth) {
      return cut;
    }
  }
  return '';
}

/** How many rows of the table the title screen shows. */
export const TITLE_ROWS = 6;
/** The rank column's right edge, in from the box's left side, wide enough for one digit. */
const TITLE_RANK_RIGHT = 10;
/** Room between a rank and its name. */
const RANK_NAME_GAP = 5;
/** The space inside a title table box on either side. */
const TITLE_TABLE_PADDING = 6;

/**
 * Where a title table row's rank, name and score go: the rank right-aligned
 * in a narrow column, the name after it, and the score right-aligned, with the
 * name given only the room left before the score.
 */
export function titleRowColumns(
  box: { readonly x: number; readonly width: number },
  scoreWidth: number,
): { rankRight: number; nameX: number; nameWidth: number; scoreRight: number } {
  const rankRight = box.x + TITLE_RANK_RIGHT;
  const nameX = rankRight + RANK_NAME_GAP;
  const scoreRight = box.x + box.width - TITLE_TABLE_PADDING;
  return { rankRight, nameX, nameWidth: scoreRight - scoreWidth - NAME_SCORE_GAP - nameX, scoreRight };
}

/** How many rows of the table the GAME OVER window has room for. */
export const RESULT_ROWS = 6;

export interface TableRow {
  readonly entry: ScoreEntry;
  /** The place in the table, from 1. */
  readonly rank: number;
  readonly mine: boolean;
}

/**
 * The rows of a table to show: the top ones, but when the player's own entry
 * (`highlight`, -1 for none) ranks below them, it takes the last row, so a
 * player who has just made the table always sees where.
 */
export function tableRows(table: readonly ScoreEntry[], highlight: number, count: number): TableRow[] {
  const rows = table.slice(0, count).map((entry, i) => ({ entry, rank: i + 1, mine: i === highlight }));
  const mine = table[highlight];
  if (highlight >= count && mine && rows.length > 0) {
    rows[rows.length - 1] = { entry: mine, rank: highlight + 1, mine: true };
  }
  return rows;
}

/**
 * The BEST box. While a game is on, its score counts as soon as it passes the
 * best. Once the results are up, the score has been saved or skipped, so the
 * box shows the top of the table the player can see, not a score Esc threw away.
 * Nor does it give a score away that is still being counted.
 */
export function bestShown(screen: Screen, best: number, score: number): number {
  return screen.kind === 'results' || screen.kind === 'tally' ? best : Math.max(best, score);
}

/** Minutes and seconds. */
export function formatTime(ms: number): string {
  const seconds = Math.floor(ms / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

/**
 * What the help bar says. Without focus no key reaches the game, so it says how
 * to get it back. Played with a pad it names the pad's buttons, and with fingers
 * what they do, never a key the player does not have.
 */
export function helpFor(
  screen: Screen,
  nowMs: number,
  focused: boolean,
  playedWith: PlayedWith = 'keys',
): string {
  if (!focused) {
    return playedWith === 'keys' ? FOCUS_HINT : TOUCH_FOCUS_HINT;
  }
  if (playedWith === 'fingers') {
    return fingersHelpFor(screen, nowMs);
  }
  const touch = playedWith === 'pad';
  switch (screen.kind) {
    case 'title': {
      const hints = touch ? TOUCH_TITLE_HINTS : TITLE_HINTS;
      return hints[Math.floor(nowMs / TITLE_HINT_MS) % hints.length]!;
    }
    case 'levels': {
      // B-TYPE has its height to choose once its level is.
      const ok = screen.on === 'level' && screen.height !== null ? 'HEIGHT' : 'START';
      const back = screen.on === 'height' ? 'LEVEL' : 'TITLE';
      return touch ? `D-PAD CHOOSE   OK ${ok}   BACK ${back}` : `ARROWS CHOOSE   ENTER ${ok}   ESC ${back}`;
    }
    case 'ready':
    case 'playing':
      return touch ? 'UP TURN   OK DROP   BACK PAUSE' : 'Z X TURN  C HOLD  SPACE DROP  P PAUSE';
    case 'paused':
      return touch ? 'OK SELECT   BACK RESUME' : 'ENTER SELECT   ESC RESUME';
    case 'toppingOut':
      return '';
    case 'rocket':
    case 'tally':
      return touch ? 'OK NEXT' : 'ENTER NEXT';
    case 'nameEntry':
      // Esc throws the score away, so the bar must say so.
      return touch ? 'D-PAD SPELL   OK SAVE   BACK SKIP' : 'TYPE YOUR NAME   ENTER SAVE   ESC SKIP';
    case 'results':
      // Esc leaves for the title from either choice, so the bar says so.
      return touch ? 'D-PAD CHOOSE   OK SELECT   BACK TITLE' : 'ARROWS CHOOSE   ENTER SELECT   ESC TITLE';
  }
}

function fingersHelpFor(screen: Screen, nowMs: number): string {
  switch (screen.kind) {
    case 'title':
      return FINGERS_TITLE_HINTS[Math.floor(nowMs / TITLE_HINT_MS) % FINGERS_TITLE_HINTS.length]!;
    case 'levels':
      return 'TAP TWICE TO START';
    case 'ready':
    case 'playing':
      return 'TAP TURN   FLICK DROP';
    case 'paused':
    case 'results':
      return 'TAP TO CHOOSE';
    case 'toppingOut':
      return '';
    case 'rocket':
    case 'tally':
      return 'TAP FOR NEXT';
    case 'nameEntry':
      return 'TAP THE BOX TO TYPE';
  }
}

/** The button in the title bar for a player with only fingers, who has no key to pause or go back with. */
export function barButton(screen: Screen): string | null {
  switch (screen.kind) {
    case 'ready':
    case 'playing':
      return 'PAUSE';
    case 'levels':
      return 'BACK';
    default:
      return null;
  }
}
