import { BOARD_WIDTH, BUFFER_ROWS, VISIBLE_ROWS, type CellValue } from '../core/board';
import { pieceCells, type Game } from '../core/game';
import { shapeOf, type PieceKind } from '../core/pieces';
import { handheldPictures } from '../core/rules';
import { PACES, ROUNDS_TO_WIN } from '../core/versus';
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
import { BAR_HEIGHT, CELL, sideNameAt, titleBoxes, WIDE, type Layout, type Rect } from './layout';
import { PEOPLE_COLOURS, PERSON_HEIGHT, PERSON_WIDTH, personPicture } from './people';
import { ROCKETS, ROCKET_COLOURS } from './rockets';
import { targetAt, type PlacedTarget, type Target } from './targets';
import type { PixelFont, TextStyle } from './pixelFont';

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

const GRID_CELL_HEIGHT = 18;

/** The windows of the levels and, for a game that has them, the heights: centred on the screen together. */
export function gridBoxes(layout: Layout, withHeights: boolean): { levels: Rect; heights: Rect | null } {
  const { y, height, gap } = layout.grids;
  const levels = withHeights ? layout.both.levels : layout.levels.width;
  const heights = layout.both.heights;
  const x = Math.floor((layout.width - (withHeights ? levels + gap + heights : levels)) / 2);
  return {
    levels: { x, y, width: levels, height },
    heights: withHeights ? { x: x + levels + gap, y, width: heights, height } : null,
  };
}

/** Where a number stands in a grid of `columns` in a window. Neighbours share the line between them. */
export function gridCell(box: Rect, columns: number, at: number, cellWidth: number): Rect {
  const across = cellWidth - 1;
  const down = GRID_CELL_HEIGHT - 1;
  return {
    x: box.x + Math.floor((box.width - (columns * across + 1)) / 2) + (at % columns) * across,
    y: box.y + 20 + Math.floor(at / columns) * down,
    width: cellWidth,
    height: GRID_CELL_HEIGHT,
  };
}

/** How far apart the squares that count the rounds won are. */
const WIN_STEP = 9;
/** A winner is this long in the air, and as long on the ground. */
const JUMP_MS = 260;

/** A rocket goes up under this many stars. */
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

const PREVIEW_SLOT = 18;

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

export interface RoundWins {
  readonly you: number;
  readonly blue: number;
}

/** Everything the renderer needs to draw one frame. */
export interface SceneState {
  readonly screen: Screen;
  readonly game: Game | null;
  /** The other player, in a game for two: how high he is, and the rounds each has won. */
  readonly against: { readonly height: number; readonly wins: RoundWins } | null;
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
  /** The game chosen is the one for two, which keeps no scores: the title has the two of them instead. */
  readonly forTwo: boolean;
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
  /** Where everything goes. The canvas is to be this size. */
  layout: Layout = WIDE;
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
    } else if (state.screen.kind === 'twoPlayer') {
      this.twoPlayerScreen(state, state.screen);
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
      } else if (state.screen.kind === 'round') {
        this.roundOver(state.screen);
      }
    }

    this.titleBar(state);
    this.helpBar(helpFor(state.screen, state.nowMs, state.focused, state.playedWith), state.nowMs);
  }

  // --- Chrome ----------------------------------------------------------------

  private backdrop(white: boolean): void {
    const ctx = this.ctx;
    ctx.fillStyle = white ? CREAM_LIT : BACKDROP;
    ctx.fillRect(0, 0, this.layout.width, this.layout.height);
    if (white) {
      return;
    }
    // Two-pixel bands, the way the party screens of the handheld games are never one flat colour.
    ctx.fillStyle = BACKDROP_BAND;
    for (let y = 2; y < this.layout.height; y += 4) {
      ctx.fillRect(0, y, this.layout.width, 2);
    }
  }

  private titleBar(state: SceneState): void {
    const ctx = this.ctx;
    ctx.fillStyle = BAR;
    ctx.fillRect(0, 0, this.layout.width, BAR_HEIGHT);
    ctx.fillStyle = FRAME;
    ctx.fillRect(0, BAR_HEIGHT, this.layout.width, 1);
    const textY = Math.floor((BAR_HEIGHT - this.font.capHeight) / 2);
    this.text('PALLET BLOCKS', 6, textY, { color: GOLD });
    let right = this.layout.width - 6;
    const button = state.playedWith === 'fingers' ? barButton(state.screen) : null;
    if (button) {
      const width = this.font.measure(button);
      this.text(button, right, textY, { color: BAR_TEXT, align: 'right' });
      this.targets.push({ target: { kind: 'back' }, x: right - width, y: 0, width, height: BAR_HEIGHT });
      right -= width + 10;
    }
    const told = [state.playerName, state.muted ? 'SOUND OFF' : null].filter(Boolean).join('  ');
    // Told only where there is room for it.
    if (told && this.font.measure(told) <= right - 6 - this.font.measure('PALLET BLOCKS') - 8) {
      this.text(told, right, textY, { color: BAR_MUTED, align: 'right' });
    }
  }

  private helpBar(whole: string, nowMs: number): void {
    if (!this.layout.helpBar) {
      return;
    }
    const hint = hintShown(whole, nowMs, (text) => this.font.measure(text) <= this.layout.width - 6);
    const ctx = this.ctx;
    const top = this.layout.height - BAR_HEIGHT;
    ctx.fillStyle = FRAME;
    ctx.fillRect(0, top - 1, this.layout.width, 1);
    ctx.fillStyle = BAR;
    ctx.fillRect(0, top, this.layout.width, BAR_HEIGHT);
    this.text(hint, this.layout.width / 2, top + Math.floor((BAR_HEIGHT - this.font.capHeight) / 2), {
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
    const { hold, next, preview, panels } = this.layout;
    this.sideWindow('HOLD', hold, state.white);
    const shown = piecesShown(state.screen);
    if (game.held && shown) {
      const shake =
        state.holdRefusedAtMs === null ? 0 : holdShakeOffset(state.effectsMs - state.holdRefusedAtMs);
      this.previewPiece(game.held, { ...hold, x: hold.x + shake }, 0, !game.canHold);
    }
    this.sideWindow('NEXT', next, state.white);
    if (shown) {
      game.preview.forEach((kind, i) => this.previewPiece(kind, next, i * preview.step, false));
    }

    const best = formatScore(bestShown(state.screen, state.best, game.scoreCounts ? game.score : 0));
    if (panels) {
      this.stats(game, state, panels.stats);
      this.callout(state, game, panels.callout);
      this.window(panels.best);
      if (state.against) {
        this.rounds(state.against.wins, panels.best);
        this.marks(state.against.height);
        this.well(state, game);
        return;
      }
      this.heading(state.tableTitle === 'LEADERBOARD' ? 'TOP SCORE' : 'BEST', panels.best);
      this.text(best, panels.best.x + panels.best.width - 6, panels.best.y + 21, {
        color: INK,
        align: 'right',
      });
    } else {
      this.numbers(game, state, best);
      if (state.against) {
        this.marks(state.against.height);
      }
    }

    this.well(state, game);
  }

  /** HOLD's window or NEXT's. One too narrow for its name has it over the top. */
  private sideWindow(label: string, box: Rect, white: boolean): void {
    this.window(box);
    if (this.layout.panels) {
      this.heading(label, box);
    } else {
      const { x, y } = sideNameAt(box);
      this.text(label, x, y, { color: white ? INK : BAR_MUTED, align: 'center' });
    }
  }

  /**
   * Along the top, where there is no room at the sides: the lines, the score
   * and the level, and under the score the best one, or what the last rows
   * were worth.
   */
  private numbers(game: Game, state: SceneState, best: string): void {
    const y = this.layout.numbersY;
    const below = y + this.font.capHeight + 4;
    const centre = this.layout.width / 2;
    const left = 5;
    const right = this.layout.width - 5;
    // On the white of a flash it is all in ink.
    const bright = state.white ? INK : CREAM_LIT;
    const soft = state.white ? INK : BAR_MUTED;
    const next = game.rules.nextLevelAt(game.startLevel, game.lines);
    const lines = String(game.linesShown);
    this.text('LINES', left, y, { color: soft });
    this.text(lines, left, below, { color: bright });
    if (next !== null) {
      this.text(`/${next}`, left + this.font.measure(lines) + 1, below, { color: soft });
    }
    const levelLit = this.levelLit(state);
    this.text('LEVEL', right, y, { color: levelLit ? GOLD : soft, align: 'right' });
    this.text(String(game.level), right, below, { color: levelLit ? GOLD : bright, align: 'right' });
    if (state.against) {
      const { you, blue } = state.against.wins;
      this.text('YOU - BLUE', centre, y, { color: soft, align: 'center' });
      this.text(`${you} - ${blue}`, centre, below, { color: bright, align: 'center' });
      return;
    }
    if (game.rules.goalLines !== null) {
      this.text('HEIGHT', centre, y, { color: soft, align: 'center' });
      this.text(String(game.height), centre, below, { color: bright, align: 'center' });
      return;
    }
    this.text(formatScore(game.score), centre, y, { color: bright, align: 'center' });
    const callout = state.callout;
    const fresh = callout && callout.points > 0 && state.effectsMs - callout.atMs <= CALLOUT_MS;
    if (!fresh) {
      this.text(best, centre, below, { color: soft, align: 'center' });
    } else if (!isBlinkedOut(state.effectsMs - callout.atMs)) {
      this.text(`+${formatScore(callout.points)}`, centre, below, {
        color: state.white ? INK : GOLD,
        align: 'center',
      });
    }
  }

  /** The rounds each has won, where the best score is in a game for one. */
  private rounds(wins: RoundWins, box: Rect): void {
    this.heading('ROUNDS', box);
    const y = box.y + 21;
    this.text(`YOU ${wins.you}`, box.x + 6, y, { color: INK });
    this.text(`BLUE ${wins.blue}`, box.x + box.width - 6, y, { color: INK, align: 'right' });
  }

  /** Beside the well, a mark for each row the other player's stack is high. */
  private marks(height: number): void {
    const { x, foot, width, step } = this.layout.marks;
    for (let row = 1; row <= VISIBLE_ROWS; row += 1) {
      this.ctx.fillStyle = row <= height ? GOLD : BACKDROP_BAND;
      this.ctx.fillRect(x, foot - row * step + 1, width, step - 2);
    }
  }

  /** While a new level is announced its number flashes: the speed has just gone up. */
  private levelLit(state: SceneState): boolean {
    const banner = state.banner?.kind === 'level' ? state.banner : null;
    const age = banner ? state.effectsMs - banner.atMs : Infinity;
    return !!banner && age < banner.durationMs && Math.floor(age / 150) % 2 === 0;
  }

  private stats(game: Game, state: SceneState, box: Rect): void {
    this.window(box);
    const left = box.x + 6;
    const right = box.x + box.width - 6;
    // A game with an end to reach has no score until it gets there: its height stands there instead.
    const height = game.rules.goalLines === null ? null : String(game.height);
    this.heading(height === null ? 'SCORE' : 'HEIGHT', box);
    this.text(height ?? formatScore(game.score), right, box.y + 18, { color: INK, align: 'right' });
    this.divider(box, box.y + 31);
    const levelLit = this.levelLit(state);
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

  private callout(state: SceneState, game: Game, box: Rect): void {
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
    const { well } = this.layout;
    this.window({ ...well, y: well.y + bump });
    const fieldY = this.layout.field.y + bump;

    ctx.fillStyle = state.white ? CREAM_LIT : WELL;
    ctx.fillRect(this.layout.field.x, fieldY, FIELD_WIDTH, FIELD_HEIGHT);

    if (!piecesShown(screen)) {
      return;
    }

    // A dot at every cell corner: enough of a grid to line up by, quiet enough to ignore.
    ctx.fillStyle = state.white ? CREAM_LIT : WELL_GRID;
    for (let x = 1; x < BOARD_WIDTH; x += 1) {
      for (let y = 1; y < VISIBLE_ROWS; y += 1) {
        ctx.fillRect(this.layout.field.x + x * CELL - 1, fieldY + y * CELL - 1, 2, 2);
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
        const px = this.layout.field.x + x * CELL;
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
            this.ghost(this.layout.field.x + x * CELL, fieldY + offset, BLOCK_TONES[piece.kind]);
          }
        }
      }
      const shade = lockShade(game.lockProgress);
      for (const [x, y] of pieceCells(piece)) {
        const offset = rowOffset(y);
        if (offset !== null) {
          this.block(this.layout.field.x + x * CELL, fieldY + offset, BLOCK_TONES[piece.kind], 'normal');
          if (shade > 0) {
            ctx.fillStyle = WELL;
            ctx.globalAlpha = shade;
            ctx.fillRect(this.layout.field.x + x * CELL, fieldY + offset, CELL, CELL);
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
        this.text(word, this.layout.field.x + FIELD_WIDTH / 2, fieldY + 56, {
          ...TITLE_TEXT,
          align: 'center',
          scale: 2,
        });
      }
    }
    // A round lost is not the end of a game for two.
    if (screen.kind === 'toppingOut' && !state.against && screen.elapsedMs > VISIBLE_ROWS * CURTAIN_ROW_MS) {
      this.text('GAME', this.layout.field.x + FIELD_WIDTH / 2, fieldY + 52, {
        ...TITLE_TEXT,
        align: 'center',
        scale: 2,
      });
      this.text('OVER', this.layout.field.x + FIELD_WIDTH / 2, fieldY + 76, {
        ...TITLE_TEXT,
        align: 'center',
        scale: 2,
      });
    }
  }

  /** A big moment across the middle of the well: lettering only, so the stack shows through around it. */
  private banner(banner: ShownBanner, effectsMs: number, fieldY: number): void {
    const age = effectsMs - banner.atMs;
    if (age >= banner.durationMs || isBlinkedOut(age)) {
      return;
    }
    const font = this.font;
    const centre = this.layout.field.x + FIELD_WIDTH / 2;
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
      ctx.fillRect(this.layout.field.x + column.x * CELL + 2, y0, CELL - 4, y1 - y0);
      ctx.fillStyle = tones.base;
      ctx.fillRect(this.layout.field.x + column.x * CELL + 3, y0, CELL - 6, y1 - y0);
    }
  }

  // --- Pieces ----------------------------------------------------------------

  /** One block, 8x8 in the well: lit top-left edge, shaded bottom-right edge, a glint in the corner. */
  private block(
    px: number,
    py: number,
    tones: BlockTones,
    mode: 'normal' | 'flash' | 'dim',
    size: number = CELL,
  ): void {
    const ctx = this.ctx;
    if (mode === 'flash') {
      ctx.fillStyle = CREAM_LIT;
      ctx.fillRect(px, py, CELL, CELL);
      return;
    }
    const t = mode === 'dim' ? BLOCK_TONES.G : tones;
    ctx.fillStyle = t.base;
    ctx.fillRect(px, py, size, size);
    ctx.fillStyle = t.light;
    ctx.fillRect(px, py, size - 1, 1);
    ctx.fillRect(px, py + 1, 1, size - 2);
    ctx.fillStyle = t.dark;
    ctx.fillRect(px, py + size - 1, size, 1);
    ctx.fillRect(px + size - 1, py, 1, size - 1);
    if (size === CELL) {
      ctx.fillStyle = CREAM_LIT;
      ctx.fillRect(px + 1, py + 1, 2, 1);
      ctx.fillRect(px + 1, py + 2, 1, 1);
    }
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

  /** A piece centred in a slot of a side window, `down` from its first, as it looks when it spawns. */
  private previewPiece(kind: PieceKind, box: Rect, down: number, dim: boolean): void {
    const { cell, step, top: inset } = this.layout.preview;
    const slot = Math.min(step, PREVIEW_SLOT);
    const cells = shapeOf(kind, 0);
    const xs = cells.map(([cx]) => cx);
    const ys = cells.map(([, cy]) => cy);
    const minX = Math.min(...xs);
    const minY = Math.min(...ys);
    const w = (Math.max(...xs) - minX + 1) * cell;
    const h = (Math.max(...ys) - minY + 1) * cell;
    const left = box.x + Math.floor((box.width - w) / 2);
    const top = box.y + inset + down + Math.floor((slot - h) / 2);
    for (const [cx, cy] of cells) {
      const x = left + (cx - minX) * cell;
      const y = top + (cy - minY) * cell;
      this.block(x, y, BLOCK_TONES[kind], dim ? 'dim' : 'normal', cell);
    }
  }

  // --- Menus and windows -----------------------------------------------------

  private pauseMenu(cursor: number): void {
    const { field } = this.layout;
    const box = { x: field.x + 6, y: field.y + 46, width: FIELD_WIDTH - 12, height: 62 };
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
    const place = this.layout.name;
    const box = {
      x: place.x,
      y: pad ? place.y - 1 : fingers ? place.fingersY : place.y,
      width: place.width,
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
    ctx.fillRect(0, 0, this.layout.width, this.layout.height);
    for (let i = 0; i < STARS; i += 1) {
      ctx.fillStyle = i % 4 === 0 ? CREAM_LIT : BAR_MUTED;
      ctx.fillRect(
        (i * 97 + 13) % this.layout.width,
        BAR_HEIGHT + 4 + ((i * 53) % (this.layout.groundY - 50)),
        1,
        1,
      );
    }

    const picture = ROCKETS[size];
    const width = picture[0]!.length;
    const left = Math.floor((this.layout.width - width) / 2);
    const top = this.layout.groundY - picture.length - climbAt(elapsedMs);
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
    this.picture(picture, ROCKET_COLOURS, left, top);

    // The ground is in front of the flame, and the smoke in front of it all.
    ctx.fillStyle = BLOCK_TONES.G.base;
    ctx.fillRect(this.layout.width / 2 - 34, this.layout.groundY, 68, 4);
    ctx.fillStyle = BLOCK_TONES.G.dark;
    ctx.fillRect(this.layout.width / 2 - 34, this.layout.groundY + 4, 68, 3);
    ctx.fillStyle = BACKDROP_BAND;
    ctx.fillRect(0, this.layout.groundY + 7, this.layout.width, this.layout.height - this.layout.groundY - 7);
    ctx.fillStyle = BACKDROP;
    ctx.fillRect(0, this.layout.groundY + 9, this.layout.width, this.layout.height - this.layout.groundY - 9);
    for (const { x, y, radius, tone } of smokePuffs(elapsedMs)) {
      this.disc(
        this.layout.width / 2 + x,
        this.layout.groundY + 3 + y,
        radius,
        [CREAM_DIM, CREAM, CREAM_LIT][tone]!,
      );
    }
  }

  /** The tower beside a rocket: two posts and the cross-pieces between them. */
  private launchTower(x: number, height: number): void {
    const ctx = this.ctx;
    ctx.fillStyle = BLOCK_TONES.G.dark;
    ctx.fillRect(x, this.layout.groundY - height, 1, height);
    ctx.fillRect(x + 8, this.layout.groundY - height, 1, height);
    for (let y = 0; y < height; y += 1) {
      const across = y % 16;
      ctx.fillRect(x + (across < 8 ? across : 16 - across), this.layout.groundY - 1 - y, 1, 1);
    }
    ctx.fillRect(x, this.layout.groundY - height, 13, 1);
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
    const box = this.layout.tally;
    this.window(box);
    this.text('CLEAR!', box.x + box.width / 2, box.y + 6, { ...TITLE_TEXT, align: 'center', scale: 2 });

    // With no room for how many of each beside its name, that goes under it.
    const narrow = this.layout.panels === null;
    const margin = narrow ? 12 : 24;
    const left = box.x + margin;
    const right = box.x + box.width - margin;
    const { rows, total } = tallyAt(game, elapsedMs);
    rows.forEach((row, i) => {
      const y = box.y + (narrow ? 29 + i * 23 : 38 + i * 17);
      this.text(row.label, left, y, { color: INK_SOFT });
      if (row.count !== null && row.each !== null) {
        const sum = `${row.count} x ${formatScore(row.each)}`;
        if (narrow) {
          this.text(sum, left, y + 10, { color: INK });
        } else {
          this.text(sum, box.x + 128, y, { color: INK, align: 'right' });
        }
      }
      this.text(formatScore(row.points), right, y, { color: INK, align: 'right' });
    });
    const foot = box.y + box.height - (narrow ? 15 : 25);
    this.divider(box, foot - (narrow ? 6 : 10));
    this.text('SCORE', left, foot, { color: RED });
    this.text(formatScore(total), right, foot, { color: INK, align: 'right' });
  }

  private results(state: SceneState, cursor: number): void {
    const game = state.game;
    const box = this.layout.results;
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
      const score = formatScore(entry.score);
      const nameWidth = right - this.font.measure(score) - NAME_SCORE_GAP - (left + 16);
      this.text(this.fitted(entry.name, nameWidth), left + 16, y, { color: INK });
      this.text(score, right, y, { color: INK, align: 'right' });
    });

    this.divider(box, box.y + box.height - 21);
    this.resultItems(box, cursor);
  }

  /** PLAY AGAIN and TITLE, along the foot of a window. */
  private resultItems(box: Rect, cursor: number): void {
    const itemY = box.y + box.height - 15;
    RESULT_ITEMS.forEach((item, i) => {
      const inset = box.width >= 200 ? [24, 70] : [15, 38];
      const x = i === 0 ? box.x + inset[0]! : box.x + box.width - inset[1]!;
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

    const centre = this.layout.width / 2;
    const { title } = this.layout;
    const { menu: menuBox, table: tableBox } = titleBoxes(this.layout, state.titleItems.length);
    this.text('PALLET', centre, title.y, { ...TITLE_TEXT, align: 'center', scale: 3 });
    this.text('BLOCKS', centre, title.y + title.step, { ...TITLE_TEXT, align: 'center', scale: 3 });

    this.window(menuBox);
    const cursor = state.screen.kind === 'title' ? state.screen.cursor : 0;
    this.menu(state.titleItems, cursor, menuBox.x + 12, menuBox.y + 8, 13);

    this.window(tableBox);
    this.heading(state.tableTitle, tableBox);
    if (state.forTwo) {
      this.pair(tableBox);
      return;
    }
    const rows = tableRows(state.table, -1, Math.min(TITLE_ROWS, Math.floor((tableBox.height - 19) / 12)));
    if (rows.length === 0) {
      this.text(
        'NO SCORES YET',
        tableBox.x + tableBox.width / 2,
        tableBox.y + Math.floor((tableBox.height - 12) / 2),
        {
          color: INK_SOFT,
          align: 'center',
        },
      );
    }
    rows.forEach(({ entry, rank }, i) => {
      const y = tableBox.y + 19 + i * 12;
      const score = formatScore(entry.score);
      const columns = titleRowColumns(tableBox, this.font.measure(score));
      this.text(`${rank}`, columns.rankRight, y, { color: INK_SOFT, align: 'right' });
      this.text(this.fitted(entry.name, columns.nameWidth), columns.nameX, y, { color: INK });
      this.text(score, columns.scoreRight, y, { color: INK, align: 'right' });
    });
  }

  /** The levels, in two rows of five, and the heights in two of three, over the best scores of what is chosen. */
  private levelsScreen(state: SceneState, screen: Extract<Screen, { kind: 'levels' }>): void {
    this.fallingDecor(state.nowMs);
    const centre = this.layout.width / 2;
    this.text(screen.type, centre, this.layout.grids.titleY, { ...TITLE_TEXT, align: 'center', scale: 2 });

    const blinkOn = Math.floor(state.nowMs / 300) % 2 === 0;
    const { levels, heights } = gridBoxes(this.layout, screen.height !== null);
    const { cell } = heights ? this.layout.both : this.layout.levels;
    this.window(levels);
    this.heading('LEVEL', levels);
    this.grid(
      (at) => ({ kind: 'grid', on: 'level', at }),
      levels,
      GRID_COLUMNS,
      GRID_LEVELS,
      screen.level,
      screen.on !== 'level' || blinkOn,
      cell,
    );
    if (heights && screen.height !== null) {
      const lit = screen.on !== 'height' || blinkOn;
      this.window(heights);
      this.heading('HEIGHT', heights);
      this.grid(
        (at) => ({ kind: 'grid', on: 'height', at }),
        heights,
        HEIGHT_COLUMNS,
        GRID_HEIGHTS,
        screen.height,
        lit,
        cell,
      );
    }

    const { top } = this.layout;
    this.window(top);
    this.heading('TOP SCORES', top);
    const rows = tableRows(state.table, -1, TOP_SIZE);
    if (rows.length === 0) {
      this.text('NO SCORES YET', centre, top.y + 31, { color: INK_SOFT, align: 'center' });
    }
    rows.forEach(({ entry, rank }, i) => {
      const y = top.y + 19 + i * 12;
      this.text(`${rank}`, top.x + 16, y, { color: INK_SOFT, align: 'right' });
      const score = formatScore(entry.score);
      const nameWidth = top.width - 30 - this.font.measure(score) - NAME_SCORE_GAP;
      this.text(this.fitted(entry.name, nameWidth), top.x + 22, y, { color: INK });
      this.text(score, top.x + top.width - 8, y, { color: INK, align: 'right' });
    });
  }

  /** A height for each of the two, and how fast BLUE is. */
  private twoPlayerScreen(state: SceneState, screen: Extract<Screen, { kind: 'twoPlayer' }>): void {
    this.fallingDecor(state.nowMs);
    const { twoPlayer } = this.layout;
    this.text('2 PLAYER', this.layout.width / 2, twoPlayer.titleY, {
      ...TITLE_TEXT,
      align: 'center',
      scale: 2,
    });

    const blinkOn = Math.floor(state.nowMs / 300) % 2 === 0;
    const { on, chosen } = screen;
    for (const who of ['you', 'blue'] as const) {
      const box = twoPlayer[who];
      this.window(box);
      this.heading(who.toUpperCase(), box);
      this.text('HIGH', box.x + box.width - 6, box.y + 5, { color: INK_SOFT, align: 'right' });
      const lit = on !== who || blinkOn;
      const target = (at: number): Target => ({ kind: 'choice', on: who, at });
      this.grid(target, box, HEIGHT_COLUMNS, GRID_HEIGHTS, chosen[who], lit, twoPlayer.cell);
    }

    const { pace } = twoPlayer;
    this.window(pace);
    this.heading('SPEED', pace);
    this.grid(
      (at) => ({ kind: 'choice', on: 'pace', at }),
      pace,
      pace.columns,
      PACES.length,
      chosen.pace,
      on !== 'pace' || blinkOn,
      pace.cell,
      (at) => PACES[at]!.name,
    );
  }

  /** A round for two is over: the winner jumps for joy and the loser hangs his head, over the rounds each has. */
  private roundOver({ winner, wins, cursor, elapsedMs }: Extract<Screen, { kind: 'round' }>): void {
    const box = this.layout.round;
    this.shade();
    this.window(box);
    const centre = box.x + box.width / 2;
    const word = winner === 'draw' ? 'DRAW' : winner === 'you' ? 'YOU WIN' : 'BLUE WINS';
    this.text(word, centre, box.y + 7, { ...TITLE_TEXT, align: 'center', scale: 2 });

    const feet = box.y + 66;
    for (const who of ['you', 'blue'] as const) {
      const x = centre + (who === 'you' ? -1 : 1) * Math.floor(box.width / 4);
      const up = who === winner && Math.floor(elapsedMs / JUMP_MS) % 2 === 0;
      const pose = who === winner ? (up ? 'cheer' : 'stand') : winner === 'draw' ? 'stand' : 'mope';
      const picture = personPicture(who, pose);
      this.picture(picture, PEOPLE_COLOURS, x - PERSON_WIDTH / 2, feet - PERSON_HEIGHT - (up ? 4 : 0));

      this.text(who.toUpperCase(), x, feet + 5, { color: INK, align: 'center' });
      const across = ROUNDS_TO_WIN * WIN_STEP - 2;
      for (let win = 0; win < ROUNDS_TO_WIN; win += 1) {
        const left = x - across / 2 + win * WIN_STEP;
        this.ctx.fillStyle = FRAME;
        this.ctx.fillRect(left, feet + 17, WIN_STEP - 2, WIN_STEP - 2);
        this.ctx.fillStyle = win < wins[who] ? GOLD : CREAM_DIM;
        this.ctx.fillRect(left + 1, feet + 18, WIN_STEP - 4, WIN_STEP - 4);
      }
    }

    this.divider(box, box.y + box.height - 21);
    if (cursor === null) {
      this.text('NEXT ROUND', centre, box.y + box.height - 15, { color: INK, align: 'center' });
    } else {
      this.resultItems(box, cursor);
    }
  }

  /** The two of them, where a game for one has its scores. */
  private pair(box: Rect): void {
    const feet = box.y + Math.min(Math.floor(box.height / 2) + 16, box.height - 14);
    for (const who of ['you', 'blue'] as const) {
      const x = box.x + box.width / 2 + (who === 'you' ? -1 : 1) * Math.floor(box.width / 4);
      this.picture(personPicture(who, 'stand'), PEOPLE_COLOURS, x - PERSON_WIDTH / 2, feet - PERSON_HEIGHT);
      this.text(who.toUpperCase(), x, feet + 4, { color: INK, align: 'center' });
    }
  }

  /** A picture made of letters, a pixel to each. */
  private picture(
    rows: readonly string[],
    colours: Readonly<Record<string, string>>,
    left: number,
    top: number,
  ) {
    rows.forEach((row, y) => {
      [...row].forEach((letter, x) => {
        const colour = colours[letter];
        if (colour) {
          this.ctx.fillStyle = colour;
          this.ctx.fillRect(left + x, top + y, 1, 1);
        }
      });
    });
  }

  /** What there is to choose from in a window, numbers from 0 unless `label` says what. The one chosen blinks while the keys are on this grid. */
  private grid(
    target: (at: number) => Target,
    box: Rect,
    columns: number,
    count: number,
    chosen: number,
    lit: boolean,
    cellWidth: number,
    label: (at: number) => string = String,
  ): void {
    const ctx = this.ctx;
    for (let at = 0; at < count; at += 1) {
      const cell = gridCell(box, columns, at, cellWidth);
      this.targets.push({ target: target(at), ...cell });
      ctx.fillStyle = FRAME;
      ctx.fillRect(cell.x, cell.y, cell.width, cell.height);
      ctx.fillStyle = at === chosen ? (lit ? GOLD : GOLD_WASH) : CREAM;
      ctx.fillRect(cell.x + 1, cell.y + 1, cell.width - 2, cell.height - 2);
      this.text(label(at), cell.x + cell.width / 2, cell.y + (cell.height - this.font.capHeight) / 2, {
        color: INK,
        align: 'center',
      });
    }
  }

  /** Pieces drifting down behind the title, in the backdrop's own blues. */
  private fallingDecor(nowMs: number): void {
    const kinds: PieceKind[] = ['T', 'I', 'S', 'L', 'O', 'Z', 'J', 'T'];
    const span = this.layout.height + 48;
    kinds.forEach((kind, i) => {
      const x = 4 + ((i * 37) % (this.layout.width - 32));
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
    const { width, height, helpBar } = this.layout;
    const bars = helpBar ? 2 : 1;
    this.ctx.fillRect(0, BAR_HEIGHT + 1, width, height - (BAR_HEIGHT + 1) * bars);
  }

  private fitted(name: string, width: number): string {
    return fitName(name, width, (text) => this.font.measure(text));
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
/** Two pages of a title hint are seen before the next one comes. */
const HINT_PAGE_MS = TITLE_HINT_MS / 2;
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
    case 'twoPlayer': {
      const ok = screen.on === 'pace' ? 'START' : 'NEXT';
      const back = screen.on === 'you' ? 'TITLE' : 'BACK';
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
    case 'round':
      if (screen.cursor === null) {
        return touch ? 'OK NEXT   BACK TITLE' : 'ENTER NEXT   ESC TITLE';
      }
      return touch ? 'D-PAD CHOOSE   OK SELECT   BACK TITLE' : 'ARROWS CHOOSE   ENTER SELECT   ESC TITLE';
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
    case 'twoPlayer':
      return screen.on === 'pace' ? 'TAP TWICE TO START' : 'TAP TWICE FOR NEXT';
    case 'round':
      return screen.cursor === null ? 'TAP FOR NEXT' : 'TAP TO CHOOSE';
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

/** What a help bar says is in parts, three spaces apart. */
const HINT_GAP = /\s{2,}/;

/** The help, or as much of it at a time as fits, a part or more to a page, each page in its turn. */
export function hintShown(hint: string, nowMs: number, fits: (text: string) => boolean): string {
  if (fits(hint)) {
    return hint;
  }
  const pages: string[] = [];
  for (const part of hint.split(HINT_GAP)) {
    const longer = `${pages.at(-1)}   ${part}`;
    if (pages.length > 0 && fits(longer)) {
      pages[pages.length - 1] = longer;
    } else {
      pages.push(part);
    }
  }
  return pages[Math.floor(nowMs / HINT_PAGE_MS) % pages.length]!;
}

/** The button in the title bar for a player with only fingers, who has no key to pause or go back with. */
export function barButton(screen: Screen): string | null {
  switch (screen.kind) {
    case 'ready':
    case 'playing':
      return 'PAUSE';
    case 'levels':
    case 'twoPlayer':
      return 'BACK';
    default:
      return null;
  }
}
