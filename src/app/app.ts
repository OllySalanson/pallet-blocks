import { Music } from '../audio/music';
import { Sfx, type SoundName } from '../audio/sfx';
import { Speaker } from '../audio/speaker';
import { ROCKET_TUNE, TUNES, WINNING_TUNE, type MusicType } from '../audio/tunes';
import { VISIBLE_ROWS } from '../core/board';
import { Game, type GameAction, type GameEvent, type LockResult } from '../core/game';
import { seededRandom, type Random } from '../core/random';
import { RULES, type GameType } from '../core/rules';
import { Match, PACES, Round, ROUNDS_TO_WIN } from '../core/versus';
import { FourRowsFlash } from '../render/fourRowsFlash';
import { loadGameFont, PixelFont } from '../render/pixelFont';
import {
  SceneRenderer,
  type Callout,
  type DropTrail,
  type LockFlash,
  type MenuItem,
  type ShownBanner,
} from '../render/scene';
import { CELL, chooseLayout, WIDE, type Layout } from '../render/layout';
import { LETTERBOX } from '../render/palette';
import type { Target } from '../render/targets';
import { bannerForLevel, bannerForLock, describeLock, type Banner } from './callouts';
import { borrowElement } from './borrow';
import { advance, frameDelta } from './clock';
import { NameField } from './nameField';
import { spell } from './spell';
import { slideFor, Swipes, type Gesture } from './swipes';
import {
  LocalScores,
  NAME_MAX_LENGTH,
  STORAGE_KEY,
  TOP_SIZE,
  cleanName,
  insertScore,
  isNameCharacter,
  qualifies,
  sortScores,
  type ScoreEntry,
} from './highScores';
import {
  FreshKeys,
  HeldKeys,
  gameActionFor,
  isBrowserShortcut,
  isMuteKey,
  isPauseKey,
  menuKeyFor,
  resultsKeyFor,
  type MenuKey,
} from './keys';
import {
  CURTAIN_HOLD_MS,
  CURTAIN_ROW_MS,
  GO_MS,
  GRID_HEIGHTS,
  HEIGHT_COLUMNS,
  MAX_START_LEVEL,
  PAUSE_ITEMS,
  READY_MS,
  RESULT_ITEMS,
  moveCursor,
  pauseOver,
  hasScoreToKeep,
  initialGameType,
  initialOnGrid,
  initialMusicType,
  initialStartLevel,
  moveOnGrid,
  nextGameType,
  nextMusicType,
  resumeFrom,
  stepEffectsClock,
  stepGameType,
  stepLevel,
  stepMusicType,
  titleItemsFor,
  type GridGame,
  moveTwoPlayer,
  TWO_PLAYER_CHOICES,
  type Chosen,
  type PlayedWith,
  type TwoPlayerChoice,
  type Screen,
  type TitleItem,
} from './screens';
import { ROCKET_MS, rocketCues, rocketFor } from './rocket';
import { SoundSetting } from './soundSetting';
import { tallyAt } from './tally';

/** What a finished game reports to its host. */
export interface GameOverResult {
  readonly score: number;
  readonly lines: number;
  readonly level: number;
  /** The name the score was recorded under, or null if no name was asked for. */
  readonly name: string | null;
  /** Time spent playing, not counting pauses. */
  readonly durationMs: number;
}

export interface LeaderboardEntry {
  readonly name: string;
  readonly score: number;
}

export interface PalletBlocksOptions {
  /**
   * Who is playing. When set, scores are recorded under this name and nobody is
   * asked to type one; it is also shown in the title bar.
   */
  readonly playerName?: string;
  /** Called once at the end of every MARATHON, after any name entry. The other games' scores stay in this browser. */
  readonly onGameOver?: (result: GameOverResult) => void | Promise<void>;
  /**
   * Called when the player chooses EXIT on the title screen (or presses Esc
   * there). Without it, the title screen has no EXIT.
   */
  readonly onExit?: () => void;
  /**
   * Supplies a shared leaderboard to show in place of this browser's own high
   * scores. Called on start, after each game's `onGameOver` settles, and on
   * returning to the title screen.
   */
  readonly loadLeaderboard?: () => Promise<readonly LeaderboardEntry[]>;
  /** The level the LEVEL option starts on, 1 to 15. Default: the one this browser last picked, else 1. */
  readonly startLevel?: number;
  /**
   * Whether the sound is off, music and all, for a host with a sound setting of
   * its own. Given at all, true or false, the host's setting is the one that
   * counts: this browser's own is neither read nor kept. The player can still
   * change it with M, or SOUND on the title: see `onMutedChange`.
   */
  readonly muted?: boolean;
  /**
   * Called when the player turns the sound off or on in the game, so a host's
   * own setting can follow. Not called for `setMuted`.
   */
  readonly onMutedChange?: (muted: boolean) => void;
  /**
   * How loud the tunes are, for a host with a music setting of its own: 0 is no
   * music, 1 (the default) the level they are written at, and up to 3 louder.
   * Sound effects are not changed by it.
   */
  readonly musicVolume?: number;
  /** localStorage key for this browser's high-score table. */
  readonly storageKey?: string;
  /** Take keyboard focus on mount. Defaults to true. */
  readonly autoFocus?: boolean;
  /**
   * Deal every game from this seed, so the same pieces come in the same order.
   * For practice, races and tests; leave unset for a fresh shuffle each game.
   */
  readonly seed?: number;
  /**
   * Played by the host's touch pad, which presses the arrows from its d-pad,
   * Space from OK, Esc from BACK and C from HOLD. The help bar then names those
   * buttons, OK chooses on the GAME OVER results, and a new high score's name
   * is spelt with the d-pad. Default false; `setTouch` changes it.
   */
  readonly touch?: boolean;
}

const MUTED_KEY = 'pallet-blocks:muted';
const START_LEVEL_KEY = 'pallet-blocks:start-level';
const GAME_KEY = 'pallet-blocks:game';
const GRID_LEVEL_KEYS: Readonly<Record<GridGame, string>> = {
  'A-TYPE': 'pallet-blocks:a-type-level',
  'B-TYPE': 'pallet-blocks:b-type-level',
};
const HEIGHT_KEY = 'pallet-blocks:b-type-height';
const TWO_PLAYER_KEYS: Readonly<Record<TwoPlayerChoice, string>> = {
  you: 'pallet-blocks:2-player-you',
  blue: 'pallet-blocks:2-player-blue',
  pace: 'pallet-blocks:2-player-pace',
};
const MUSIC_KEY = 'pallet-blocks:music';
const LAST_NAME_KEY = 'pallet-blocks:last-name';
const SOFT_DROP_SOUND_GAP_MS = 45;
const AFTER_GAME_INPUT_GUARD_MS = 700;
/** The level-up jingle waits for a line-clear sound to finish. */
const LEVEL_UP_SOUND_DELAY_S = 0.32;

/**
 * The whole game, mounted into one element: a canvas, the keyboard, the loop,
 * the screens, the sound and the scores.
 */
export class PalletBlocksApp {
  private readonly root: HTMLElement;
  private readonly options: PalletBlocksOptions;
  private readonly display: HTMLCanvasElement;
  private readonly displayCtx: CanvasRenderingContext2D;
  private readonly buffer: HTMLCanvasElement;
  private readonly bufferCtx: CanvasRenderingContext2D;
  private readonly speaker: Speaker;
  private readonly sound: SoundSetting;
  private readonly sfx: Sfx;
  private readonly music: Music;
  private readonly resizeObserver: ResizeObserver | null;
  private readonly fourRowsFlash = new FourRowsFlash();
  /** Whether the player's own machine asks for less motion. */
  private readonly lessMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  /** Puts the host's element back as it was before the game was mounted. */
  private readonly giveBack: () => void;
  private renderer: SceneRenderer | null = null;

  private current: Screen = { kind: 'title', cursor: 0 };
  /** Keys are ignored until this time, so a player still mashing drop at the end of a game does not skip what comes next. */
  private inputGuardUntil = 0;
  private game: Game | null = null;
  private gameType: GameType;
  private startLevel: number;
  /** The levels A-TYPE's and B-TYPE's grids are on, and the height B-TYPE's other one is. */
  private readonly gridLevels: Record<GridGame, number>;
  private height: number;
  /** The heights and BLUE's speed for a game for two, the match being played, its round, and the luck they are dealt by. */
  private chosen: Chosen;
  private match = new Match();
  private round: Round | null = null;
  private luck: Random = Math.random;
  private musicType: MusicType;
  private nowMs = 0;
  /** Like `nowMs`, but stopped while paused: in-play effects are timed by it. */
  private effectsMs = 0;
  private lastFrame: number | null = null;
  private frame = 0;
  private destroyed = false;

  private table: readonly ScoreEntry[] = [];
  private leaderboard: ScoreEntry[] | null = null;
  private highlight = -1;
  private reported = false;
  private lastName = '';
  private touch: boolean;
  /** Whether the last thing used was a finger on the screen, rather than a key. */
  private fingers = window.matchMedia('(pointer: coarse)').matches;
  /** The fingers on the screen. */
  private readonly swipes = new Map<number, Swipes>();
  private nameField: NameField | null = null;
  /** The handheld's shape, or a phone's: whichever is drawn bigger in the space there is. */
  private layout: Layout = WIDE;

  private callout: Callout | null = null;
  private banner: ShownBanner | null = null;
  /** Banners waiting for the one up now to finish. */
  private bannerQueue: Banner[] = [];
  private trail: DropTrail | null = null;
  private flash: LockFlash | null = null;
  private holdRefusedAtMs: number | null = null;
  /** Set by a hard drop, for the lock that follows it in the same batch of events. */
  private pendingDropDistance: number | null = null;
  private lastSoftDropSound = -Infinity;
  private readonly held = new HeldKeys();
  private readonly fresh = new FreshKeys();

  constructor(root: HTMLElement, options: PalletBlocksOptions = {}) {
    this.root = root;
    this.options = options;
    this.startLevel = initialStartLevel(options.startLevel, readString(START_LEVEL_KEY));
    this.gameType = initialGameType(readString(GAME_KEY));
    this.gridLevels = {
      'A-TYPE': initialOnGrid(readString(GRID_LEVEL_KEYS['A-TYPE'])),
      'B-TYPE': initialOnGrid(readString(GRID_LEVEL_KEYS['B-TYPE'])),
    };
    this.height = initialOnGrid(readString(HEIGHT_KEY), GRID_HEIGHTS);
    this.chosen = {
      you: initialOnGrid(readString(TWO_PLAYER_KEYS.you), GRID_HEIGHTS),
      blue: initialOnGrid(readString(TWO_PLAYER_KEYS.blue), GRID_HEIGHTS),
      pace: initialOnGrid(readString(TWO_PLAYER_KEYS.pace), PACES.length),
    };
    this.musicType = initialMusicType(readString(MUSIC_KEY));
    this.speaker = new Speaker();
    this.sound = new SoundSetting(this.speaker, options, {
      read: () => readString(MUTED_KEY) === '1',
      write: (on) => writeString(MUTED_KEY, on ? '1' : '0'),
    });
    this.sfx = new Sfx(this.speaker);
    this.music = new Music(this.speaker, options.musicVolume);
    this.showScores();
    this.lastName = readString(LAST_NAME_KEY) ?? '';
    this.touch = options.touch ?? false;

    this.giveBack = borrowElement(root, {
      className: 'pallet-blocks',
      attributes: {
        tabindex: '0',
        role: 'application',
        'aria-label': 'Pallet Blocks, a falling-blocks puzzle game',
      },
      style: {
        display: 'flex',
        'align-items': 'center',
        'justify-content': 'center',
        'overflow-x': 'hidden',
        'overflow-y': 'hidden',
        'outline-style': 'none',
        'background-color': LETTERBOX,
        'background-image': 'none',
        'user-select': 'none',
        'touch-action': 'none',
      },
    });

    this.display = document.createElement('canvas');
    this.display.style.display = 'block';
    this.display.style.imageRendering = 'pixelated';
    this.displayCtx = this.display.getContext('2d', { alpha: false })!;
    root.appendChild(this.display);

    this.buffer = document.createElement('canvas');
    this.buffer.width = this.layout.width;
    this.buffer.height = this.layout.height;
    this.bufferCtx = this.buffer.getContext('2d')!;

    root.addEventListener('keydown', this.onKeyDown);
    root.addEventListener('keyup', this.onKeyUp);
    root.addEventListener('pointerdown', this.onPointerDown);
    root.addEventListener('pointermove', this.onPointerMove);
    root.addEventListener('pointerup', this.onPointerUp);
    root.addEventListener('pointercancel', this.onPointerCancel);
    root.addEventListener('focusout', this.onFocusOut);
    document.addEventListener('visibilitychange', this.onVisibilityChange);

    this.resizeObserver =
      typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => this.resize());
    this.resizeObserver?.observe(root);
    window.addEventListener('resize', this.onWindowResize);
    this.resize();

    if (options.autoFocus ?? true) {
      root.focus({ preventScroll: true });
    }

    // A player who has already pressed something on the page, as one opening a
    // console in a host's game has, hears the title's tune at once.
    if (navigator.userActivation?.hasBeenActive) {
      this.speaker.unlock();
    }
    this.playTune();

    void this.refreshLeaderboard();
    void loadGameFont().then(() => {
      if (this.destroyed) {
        return;
      }
      this.renderer = new SceneRenderer(this.bufferCtx, new PixelFont());
      this.renderer.layout = this.layout;
      this.frame = requestAnimationFrame(this.tick);
    });
  }

  private get screen(): Screen {
    return this.current;
  }

  /** A new screen starts with no keys of its own: keys already down are not its. */
  private set screen(next: Screen) {
    if (next.kind !== this.current.kind) {
      this.fresh.clear();
    }
    this.current = next;
    if (next.kind !== 'nameEntry' && this.nameField) {
      // Focus comes back before the box goes, or losing it would pause the game.
      const field = this.nameField;
      this.nameField = null;
      if (field.element === document.activeElement) {
        this.focus();
      }
      field.remove();
    }
  }

  // --- Public controls ---------------------------------------------------------

  pause(): void {
    if (this.isLive()) {
      this.game?.releaseAll();
      this.screen = pauseOver(this.screen);
      this.music.pause();
      this.sfx.play('pause');
    }
  }

  resume(): void {
    if (this.screen.kind === 'paused') {
      this.toPlaying(this.screen);
      this.sfx.play('pause');
    }
  }

  restart(): void {
    this.startGame();
  }

  focus(): void {
    this.root.focus({ preventScroll: true });
  }

  /** Switches between the host's touch pad and a keyboard: see `PalletBlocksOptions.touch`. */
  setTouch(on: boolean): void {
    this.touch = on;
  }

  /** The host's sound setting has changed: see `PalletBlocksOptions.muted`. */
  setMuted(muted: boolean): void {
    this.sound.set(muted);
  }

  destroy(): void {
    this.destroyed = true;
    cancelAnimationFrame(this.frame);
    this.root.removeEventListener('keydown', this.onKeyDown);
    this.root.removeEventListener('keyup', this.onKeyUp);
    this.root.removeEventListener('pointerdown', this.onPointerDown);
    this.root.removeEventListener('pointermove', this.onPointerMove);
    this.root.removeEventListener('pointerup', this.onPointerUp);
    this.root.removeEventListener('pointercancel', this.onPointerCancel);
    this.nameField?.remove();
    this.root.removeEventListener('focusout', this.onFocusOut);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    window.removeEventListener('resize', this.onWindowResize);
    this.resizeObserver?.disconnect();
    this.speaker.close();
    this.display.remove();
    this.giveBack();
  }

  // --- The loop ----------------------------------------------------------------

  private readonly tick = (time: number): void => {
    if (this.destroyed) {
      return;
    }
    const dt = frameDelta(this.lastFrame, time);
    this.lastFrame = time;
    this.nowMs += dt;
    this.effectsMs = stepEffectsClock(this.effectsMs, this.screen, dt);
    this.update(dt);
    this.music.update();
    this.render();
    this.frame = requestAnimationFrame(this.tick);
  };

  private update(dt: number): void {
    if (this.isLive()) {
      this.updateBanner();
    }
    const screen = this.screen;
    if (screen.kind === 'ready') {
      const elapsedMs = screen.elapsedMs + dt;
      if (screen.elapsedMs < READY_MS && elapsedMs >= READY_MS) {
        this.sfx.play('go');
        this.startOrResumeTune();
        this.pressHeld();
        this.game?.applyPressedLater();
      }
      this.screen = elapsedMs >= READY_MS + GO_MS ? { kind: 'playing' } : { kind: 'ready', elapsedMs };
      if (elapsedMs >= READY_MS) {
        this.stepGame(dt);
      }
    } else if (screen.kind === 'playing') {
      this.stepGame(dt);
    } else if (screen.kind === 'toppingOut') {
      const elapsedMs = screen.elapsedMs + dt;
      this.screen = { kind: 'toppingOut', elapsedMs };
      if (elapsedMs >= VISIBLE_ROWS * CURTAIN_ROW_MS + CURTAIN_HOLD_MS) {
        this.afterCurtain();
      }
    } else if (screen.kind === 'rocket') {
      const elapsedMs = screen.elapsedMs + dt;
      this.screen = { ...screen, elapsedMs };
      this.playRocket(screen.elapsedMs, elapsedMs);
      if (elapsedMs >= ROCKET_MS) {
        this.finishGame();
      }
    } else if (screen.kind === 'round') {
      this.screen = { ...screen, elapsedMs: screen.elapsedMs + dt };
    } else if (screen.kind === 'tally' && this.game) {
      const elapsedMs = screen.elapsedMs + dt;
      this.screen = { kind: 'tally', elapsedMs };
      if (tallyAt(this.game, elapsedMs).ticks > tallyAt(this.game, screen.elapsedMs).ticks) {
        this.sfx.play('type');
      }
    }
  }

  private stepGame(dt: number): void {
    const game = this.game;
    if (!game) {
      return;
    }
    advance(this.round ?? game, dt);
    this.handleEvents(game.drainEvents());
    // He may have won, or lost, with the player's own game still going.
    if (this.round?.winner && !game.isOver) {
      this.endRound();
    }
  }

  /** Whether the picture about to be drawn is one of four rows' flashes, for a player who has not asked for less motion. */
  private isWhite(): boolean {
    const game = this.game;
    const going = game?.phase === 'clearing' && game.rules.clearLook === 'wipe' ? game : null;
    const white = this.fourRowsFlash.isWhite(
      going?.clearingRows.length ?? 0,
      going ? going.clearDelayMs - going.clearTimerMs : 0,
    );
    return white && this.screen.kind === 'playing' && !this.lessMotion.matches;
  }

  private render(): void {
    const renderer = this.renderer;
    if (!renderer) {
      return;
    }
    renderer.draw({
      screen: this.screen,
      game: this.game,
      against: this.round && { height: this.round.blue.board.stackHeight(), wins: this.match.wins },
      nowMs: this.nowMs,
      effectsMs: this.effectsMs,
      muted: this.sound.muted,
      focused: this.root.contains(document.activeElement),
      playedWith: this.playedWith,
      white: this.isWhite(),
      playerName: this.options.playerName ? cleanName(this.options.playerName) : null,
      titleItems: this.titleItems().map((item) => this.titleItem(item)),
      best: this.table[0]?.score ?? 0,
      table: this.table,
      forTwo: this.gameType === '2 PLAYER',
      tableTitle: this.tableTitle,
      highlight: this.screen.kind === 'results' ? this.highlight : -1,
      callout: this.callout,
      banner: this.banner,
      trail: this.trail,
      flash: this.flash,
      holdRefusedAtMs: this.holdRefusedAtMs,
    });
    const ctx = this.displayCtx;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.buffer, 0, 0, this.display.width, this.display.height);
    this.showNameField();
  }

  // --- Game events -------------------------------------------------------------

  private handleEvents(events: readonly GameEvent[]): void {
    let levelUp = 0;
    for (const event of events) {
      switch (event.type) {
        case 'move':
          this.sfx.play('move');
          break;
        case 'rotate':
          this.sfx.play(event.spin === 'none' ? 'rotate' : 'spin');
          break;
        case 'hold':
          this.sfx.play('hold');
          break;
        case 'holdRefused':
          this.holdRefusedAtMs = this.effectsMs;
          this.sfx.play('holdRefused');
          break;
        case 'softDrop':
          if (this.nowMs - this.lastSoftDropSound > SOFT_DROP_SOUND_GAP_MS) {
            this.sfx.play('softDrop');
            this.lastSoftDropSound = this.nowMs;
          }
          break;
        case 'hardDrop':
          this.pendingDropDistance = event.distance;
          this.sfx.play('hardDrop');
          break;
        case 'lock':
          this.onLock(event);
          break;
        case 'comeDown':
          this.sfx.play('comeDown');
          break;
        case 'levelUp':
          levelUp = event.level;
          break;
        case 'pushedUp':
          this.sfx.play('pushedUp');
          break;
        case 'won':
          if (this.round) {
            this.endRound();
            break;
          }
          this.screen = { kind: 'tally', elapsedMs: 0 };
          this.inputGuardUntil = this.nowMs + AFTER_GAME_INPUT_GUARD_MS;
          this.music.stop();
          if (this.musicType !== 'OFF') {
            this.music.play(WINNING_TUNE, true);
          }
          break;
        case 'gameOver':
          this.screen = { kind: 'toppingOut', elapsedMs: 0 };
          this.music.stop();
          this.sfx.play('gameOver');
          break;
        case 'spawn':
          // Each time a piece sets, once any full rows have gone.
          this.music.setDanger(this.game?.inDanger ?? false);
          break;
      }
    }
    if (levelUp) {
      this.showBanner(bannerForLevel(levelUp));
    }
  }

  /** Puts a banner up, or queues it behind the one already up. */
  private showBanner(banner: Banner): void {
    if (this.banner) {
      this.bannerQueue.push(banner);
    } else {
      // Up at once means alongside the line-clear sound: the jingle waits for it.
      this.raiseBanner(banner, LEVEL_UP_SOUND_DELAY_S);
    }
  }

  private updateBanner(): void {
    const banner = this.banner;
    if (banner && this.effectsMs - banner.atMs >= banner.durationMs) {
      const next = this.bannerQueue.shift();
      this.banner = null;
      if (next) {
        this.raiseBanner(next, 0);
      }
    }
  }

  /** A level banner brings the jingle with it (and the renderer flashes the LEVEL row). */
  private raiseBanner(banner: Banner, soundDelaySeconds: number): void {
    this.banner = { ...banner, atMs: this.effectsMs };
    if (banner.kind === 'level') {
      this.sfx.play('levelUp', soundDelaySeconds);
    }
  }

  private onLock(lock: LockResult): void {
    this.flash = { cells: lock.cells, atMs: this.effectsMs };
    const distance = this.pendingDropDistance;
    this.pendingDropDistance = null;
    if (distance) {
      const tops = new Map<number, number>();
      for (const [x, y] of lock.cells) {
        tops.set(x, Math.min(y, tops.get(x) ?? Infinity));
      }
      this.trail = {
        kind: lock.kind,
        atMs: this.effectsMs,
        columns: [...tops].map(([x, y]) => ({ x, fromY: y - distance, toY: y })),
      };
    }

    // A hard drop has already made its thud; a plain lock gets a click.
    const sound: SoundName | null = lock.perfectClear
      ? 'allClear'
      : lock.lines > 0
        ? (`clear${Math.min(lock.lines, 4)}` as SoundName)
        : distance === null
          ? 'lock'
          : null;
    if (sound) {
      this.sfx.play(sound);
    }
    if (lock.spin !== 'none' && lock.lines > 0) {
      this.sfx.play('spin');
    }

    // A game with an end to reach counts its points up there, and says nothing of them before.
    const told = this.game?.scoreCounts ? lock : { ...lock, points: 0 };
    const lines = describeLock(told);
    if (lines.length > 0) {
      this.callout = { lines, points: told.points, atMs: this.effectsMs };
    }
    const banner = bannerForLock(told);
    if (banner) {
      this.showBanner(banner);
    }
  }

  // --- Flow ----------------------------------------------------------------------

  /**
   * This browser's own table for the game chosen: one for the long game, one for
   * each level of A-TYPE, and one for each level and height of B-TYPE.
   */
  private get ownScores(): LocalScores {
    const key = this.options.storageKey ?? STORAGE_KEY;
    switch (this.gameType) {
      // There is no score to keep in a game for two.
      case '2 PLAYER':
      case 'MARATHON':
        return new LocalScores(key);
      case 'A-TYPE':
        return new LocalScores(`${key}:a-type:${this.gridLevels['A-TYPE']}`, TOP_SIZE);
      case 'B-TYPE':
        return new LocalScores(`${key}:b-type:${this.gridLevels['B-TYPE']}:${this.height}`, TOP_SIZE);
    }
  }

  /** The host's board, which is the long game's. */
  private get sharedScores(): readonly ScoreEntry[] | null {
    return this.gameType === 'MARATHON' ? this.leaderboard : null;
  }

  private get tableTitle(): string {
    switch (this.gameType) {
      case 'MARATHON':
        return this.leaderboard ? 'LEADERBOARD' : 'HIGH SCORES';
      case 'A-TYPE':
        return `A-TYPE LEVEL ${this.gridLevels['A-TYPE']}`;
      case 'B-TYPE':
        return `LEVEL ${this.gridLevels['B-TYPE']} HEIGHT ${this.height}`;
      case '2 PLAYER':
        return `FIRST TO ${ROUNDS_TO_WIN}`;
    }
  }

  private showScores(): void {
    this.table = this.gameType === '2 PLAYER' ? [] : (this.sharedScores ?? this.ownScores.load());
  }

  private startGame(): void {
    const { seed } = this.options;
    const type = this.gameType;
    this.luck = seed === undefined ? Math.random : seededRandom(seed);
    this.match = new Match();
    if (type === '2 PLAYER') {
      this.startRound();
      return;
    }
    this.round = null;
    this.begin(
      new Game({
        rules: RULES[type],
        startLevel: type === 'MARATHON' ? this.startLevel : this.gridLevels[type],
        height: this.height,
        random: this.luck,
      }),
    );
  }

  /** The next round of a match for two. */
  private startRound(): void {
    this.round = new Round({
      yourHeight: this.chosen.you,
      blueHeight: this.chosen.blue,
      pace: this.chosen.pace,
      random: this.luck,
    });
    this.begin(this.round.you);
  }

  private begin(game: Game): void {
    this.game = game;
    game.drainEvents();
    this.screen = { kind: 'ready', elapsedMs: 0 };
    this.callout = null;
    this.banner = null;
    this.bannerQueue = [];
    this.trail = null;
    this.flash = null;
    this.holdRefusedAtMs = null;
    this.highlight = -1;
    this.reported = false;
    this.music.stop();
    this.sfx.play('ready');
  }

  /** One of the two has won, or both at once: who it was, how many rounds each has, and the menu if that was the last. */
  private endRound(): void {
    const winner = this.round?.winner;
    if (!winner) {
      return;
    }
    this.match.record(winner);
    const champion = this.match.winner;
    this.game?.releaseAll();
    this.screen = {
      kind: 'round',
      winner,
      wins: { ...this.match.wins },
      cursor: champion ? 0 : null,
      elapsedMs: 0,
    };
    this.inputGuardUntil = this.nowMs + AFTER_GAME_INPUT_GUARD_MS;
    this.music.stop();
    if (champion === 'you' && this.musicType !== 'OFF') {
      this.music.play(WINNING_TUNE, true);
    } else {
      this.sfx.play(winner === 'you' ? 'roundWon' : 'roundLost');
    }
  }

  /** On from a round: to the next, or after the last where its menu says. */
  private roundKey(key: MenuKey, screen: Extract<Screen, { kind: 'round' }>): void {
    if (screen.cursor === null) {
      if (key === 'confirm') {
        this.sfx.play('menuSelect');
        this.startRound();
      } else if (key === 'back') {
        this.toTitle();
      }
    } else {
      this.menuAfter(key, screen.cursor, (cursor) => ({ ...screen, cursor }));
    }
  }

  /** The score the game leaves behind: none, for one with an end that was not reached. */
  private get keptScore(): number {
    return this.game?.scoreCounts ? this.game.score : 0;
  }

  /** QUIT, or with `again` RESTART: the score is kept as it is on losing, if there is one. */
  private leaveGame(again: boolean): void {
    if (hasScoreToKeep(this.keptScore)) {
      this.music.stop();
      this.finishGame(again);
    } else if (again) {
      this.startGame();
    } else {
      this.toTitle();
    }
  }

  /** The well has filled up. A great score at 1989's points sends a rocket up before anything else. */
  private afterCurtain(): void {
    if (this.round) {
      this.endRound();
      return;
    }
    const size = this.game ? rocketFor(this.game.rules, this.game.score) : null;
    if (size === null) {
      this.finishGame();
    } else {
      this.screen = { kind: 'rocket', size, elapsedMs: 0 };
      this.inputGuardUntil = this.nowMs + AFTER_GAME_INPUT_GUARD_MS;
    }
  }

  private leaveRocket(): void {
    this.sfx.endRoar();
    this.finishGame();
  }

  /** The rocket's smoke, then its engine, then its tune, which goes on until the title. */
  private playRocket(fromMs: number, toMs: number): void {
    for (const cue of rocketCues(fromMs, toMs)) {
      if (cue !== 'liftOff') {
        this.sfx.play(cue);
      } else if (this.musicType !== 'OFF') {
        this.music.play(ROCKET_TUNE);
      }
    }
  }

  /** The game has ended. With `again` a new one starts as soon as its score is dealt with. */
  private finishGame(again = false): void {
    const game = this.game;
    if (!game) {
      return;
    }
    const given = this.options.playerName ? cleanName(this.options.playerName) : null;
    const own = this.ownScores;
    if (!given && qualifies(own.load(), this.keptScore, own.size)) {
      this.screen = { kind: 'nameEntry', name: this.lastName, again };
      this.inputGuardUntil = this.nowMs + AFTER_GAME_INPUT_GUARD_MS;
      return;
    }
    this.record(given, again);
  }

  /** Saves the score under a name (if any), reports the game, and shows the results or starts again. */
  private record(name: string | null, again = false): void {
    const game = this.game;
    if (!game) {
      return;
    }
    let rank = -1;
    if (name) {
      const own = this.ownScores;
      const entry = { name, score: this.keptScore, lines: game.lines, level: game.level };
      const inserted = insertScore(own.load(), entry, own.size);
      rank = inserted.rank;
      if (rank >= 0) {
        own.save(inserted.table);
      }
    }
    this.showScores();
    if (!this.sharedScores) {
      this.highlight = rank;
    }
    if (this.screen.kind !== 'nameEntry' && !again) {
      this.inputGuardUntil = this.nowMs + AFTER_GAME_INPUT_GUARD_MS;
    }
    this.screen = { kind: 'results', cursor: 0, rank };
    // A host has one board, and the other games' points are not the same points: it is told of the long game only.
    if (this.gameType === 'MARATHON') {
      this.report({
        score: game.score,
        lines: game.lines,
        level: game.level,
        name,
        durationMs: Math.round(game.elapsedMs),
      });
    }
    if (again) {
      this.startGame();
    }
  }

  private report(result: GameOverResult): void {
    if (this.reported) {
      return;
    }
    this.reported = true;
    let settled: Promise<void>;
    try {
      settled = Promise.resolve(this.options.onGameOver?.(result));
    } catch (error) {
      settled = Promise.reject(error instanceof Error ? error : new Error(String(error)));
    }
    void settled
      .catch((error: unknown) => console.error('pallet-blocks: onGameOver failed', error))
      .then(() => this.refreshLeaderboard(result));
  }

  private async refreshLeaderboard(mine?: GameOverResult): Promise<void> {
    const load = this.options.loadLeaderboard;
    if (!load) {
      return;
    }
    try {
      const entries = await load();
      if (this.destroyed) {
        return;
      }
      this.leaderboard = sortScores(
        entries
          .filter((entry) => typeof entry?.name === 'string' && Number.isFinite(entry?.score))
          .map((entry) => ({ name: cleanName(entry.name), score: Math.floor(entry.score) })),
      );
      this.showScores();
      if (mine && this.screen.kind === 'results') {
        const name = mine.name ? cleanName(mine.name) : null;
        this.highlight = this.table.findIndex((entry) => entry.score === mine.score && entry.name === name);
      }
    } catch (error) {
      console.error('pallet-blocks: loadLeaderboard failed', error);
    }
  }

  private toTitle(): void {
    this.screen = { kind: 'title', cursor: 0 };
    this.game = null;
    this.round = null;
    this.playTune();
    this.showScores();
    void this.refreshLeaderboard();
  }

  private toPlaying(paused: Extract<Screen, { kind: 'paused' }>): void {
    this.screen = resumeFrom(paused);
    // Before GO, the held keys and the tune wait for it.
    if (this.acceptsGameInput()) {
      this.pressHeld();
      this.startOrResumeTune();
    }
  }

  /** Move and soft-drop keys held while the game could not take them act now. */
  private pressHeld(): void {
    for (const action of this.held.actions()) {
      this.game?.press(action);
    }
  }

  private isLive(): boolean {
    return this.screen.kind === 'playing' || this.screen.kind === 'ready';
  }

  private acceptsGameInput(): boolean {
    return (
      this.screen.kind === 'playing' || (this.screen.kind === 'ready' && this.screen.elapsedMs >= READY_MS)
    );
  }

  // --- Menus -----------------------------------------------------------------------

  private titleItems(): TitleItem[] {
    return titleItemsFor(this.gameType, this.options.onExit !== undefined);
  }

  private titleItem(item: TitleItem): MenuItem {
    switch (item) {
      case 'play':
        return { label: 'PLAY' };
      case 'game':
        return { label: 'GAME', value: this.gameType };
      case 'level':
        return { label: 'LEVEL', value: `< ${this.startLevel} >` };
      case 'music':
        return { label: 'MUSIC', value: this.musicType };
      case 'sound':
        return { label: 'SOUND', value: this.sound.muted ? 'OFF' : 'ON' };
      case 'exit':
        return { label: 'EXIT' };
    }
  }

  private titleKey(key: MenuKey, cursor: number): void {
    const items = this.titleItems();
    const item = items[cursor]!;
    if (key === 'up' || key === 'down') {
      this.screen = { kind: 'title', cursor: moveCursor(cursor, key === 'up' ? -1 : 1, items.length) };
      this.sfx.play('menuMove');
    } else if (key === 'left' || key === 'right') {
      if (item === 'level') {
        const next = stepLevel(this.startLevel, key === 'left' ? -1 : 1);
        if (next !== this.startLevel) {
          this.setStartLevel(next);
          this.sfx.play('menuMove');
        }
      } else if (item === 'game') {
        this.setGameType(stepGameType(this.gameType, key === 'left' ? -1 : 1));
      } else if (item === 'music') {
        this.setMusicType(stepMusicType(this.musicType, key === 'left' ? -1 : 1));
      } else if (item === 'sound') {
        this.toggleMute();
      }
    } else if (key === 'confirm') {
      if (item === 'play') {
        this.sfx.play('menuSelect');
        if (this.gameType === 'MARATHON') {
          this.startGame();
        } else if (this.gameType === '2 PLAYER') {
          this.screen = { kind: 'twoPlayer', chosen: this.chosen, on: 'you' };
        } else {
          this.screen = this.levels(this.gameType, 'level');
        }
      } else if (item === 'game') {
        this.setGameType(nextGameType(this.gameType));
      } else if (item === 'level') {
        this.setStartLevel(this.startLevel >= MAX_START_LEVEL ? 1 : this.startLevel + 1);
        this.sfx.play('menuMove');
      } else if (item === 'music') {
        this.setMusicType(nextMusicType(this.musicType));
      } else if (item === 'sound') {
        this.toggleMute();
      } else {
        this.options.onExit?.();
      }
    } else if (key === 'back') {
      this.options.onExit?.();
    }
  }

  private levels(type: GridGame, on: 'level' | 'height'): Extract<Screen, { kind: 'levels' }> {
    const height = type === 'B-TYPE' ? this.height : null;
    return { kind: 'levels', type, level: this.gridLevels[type], height, on };
  }

  /** The grid of levels, and B-TYPE's of heights after it. The three best scores under them are those of what is chosen. */
  private levelsKey(key: MenuKey, { type, on, height }: Extract<Screen, { kind: 'levels' }>): void {
    if (key === 'confirm') {
      this.sfx.play('menuSelect');
      if (on === 'level' && height !== null) {
        this.screen = this.levels(type, 'height');
      } else {
        this.startGame();
      }
    } else if (key === 'back') {
      if (on === 'height') {
        this.screen = this.levels(type, 'level');
        this.sfx.play('menuMove');
      } else {
        this.toTitle();
      }
    } else {
      const from = on === 'level' ? this.gridLevels[type] : this.height;
      const to = on === 'level' ? moveOnGrid(from, key) : moveOnGrid(from, key, HEIGHT_COLUMNS, GRID_HEIGHTS);
      if (to !== from) {
        this.chooseOnGrid(on, type, to);
      }
    }
  }

  private chooseOnGrid(on: 'level' | 'height', type: GridGame, at: number): void {
    if (on === 'level') {
      this.gridLevels[type] = at;
      writeString(GRID_LEVEL_KEYS[type], String(at));
    } else {
      this.height = at;
      writeString(HEIGHT_KEY, String(at));
    }
    this.screen = this.levels(type, on);
    this.showScores();
    this.sfx.play('menuMove');
  }

  /** A height for each of the two, and BLUE's speed, one after the other. */
  private twoPlayerKey(key: MenuKey, { on }: Extract<Screen, { kind: 'twoPlayer' }>): void {
    const at = TWO_PLAYER_CHOICES.indexOf(on);
    const go = (to: number) => {
      this.screen = { kind: 'twoPlayer', chosen: this.chosen, on: TWO_PLAYER_CHOICES[to]! };
    };
    if (key === 'confirm') {
      this.sfx.play('menuSelect');
      if (at + 1 < TWO_PLAYER_CHOICES.length) {
        go(at + 1);
      } else {
        this.startGame();
      }
    } else if (key === 'back') {
      if (at > 0) {
        this.sfx.play('menuMove');
        go(at - 1);
      } else {
        this.toTitle();
      }
    } else {
      this.chooseTwoPlayer(on, moveTwoPlayer(this.chosen, on, key, this.layout.twoPlayer.pace.columns));
    }
  }

  private chooseTwoPlayer(on: TwoPlayerChoice, chosen: Chosen): void {
    const now = this.screen;
    if (chosen[on] === this.chosen[on] && now.kind === 'twoPlayer' && now.on === on) {
      return;
    }
    this.chosen = chosen;
    writeString(TWO_PLAYER_KEYS[on], String(chosen[on]));
    this.screen = { kind: 'twoPlayer', chosen, on };
    this.sfx.play('menuMove');
  }

  /** The count after a win: the first press brings it to its end, and the next goes on. */
  private tallyKey(key: MenuKey, elapsedMs: number): void {
    if (!this.game || (key !== 'confirm' && key !== 'back')) {
      return;
    }
    this.sfx.play('menuSelect');
    if (tallyAt(this.game, elapsedMs).done) {
      this.finishGame();
    } else {
      this.screen = { kind: 'tally', elapsedMs: Infinity };
    }
  }

  private pausedKey(key: MenuKey, paused: Extract<Screen, { kind: 'paused' }>): void {
    const cursor = paused.cursor;
    if (key === 'up' || key === 'down') {
      this.screen = { ...paused, cursor: moveCursor(cursor, key === 'up' ? -1 : 1, PAUSE_ITEMS.length) };
      this.sfx.play('menuMove');
    } else if (key === 'confirm') {
      const item = PAUSE_ITEMS[cursor];
      this.sfx.play('menuSelect');
      if (item === 'RESUME') {
        this.toPlaying(paused);
      } else if (item === 'RESTART') {
        this.leaveGame(true);
      } else {
        this.leaveGame(false);
      }
    } else if (key === 'back') {
      this.resume();
    }
  }

  /** PLAY AGAIN or TITLE, once it is all over. */
  private menuAfter(key: MenuKey, cursor: number, at: (cursor: number) => Screen): void {
    if (key === 'left' || key === 'right' || key === 'up' || key === 'down') {
      const by = key === 'left' || key === 'up' ? -1 : 1;
      this.screen = at(moveCursor(cursor, by, RESULT_ITEMS.length));
      this.sfx.play('menuMove');
    } else if (key === 'confirm') {
      this.sfx.play('menuSelect');
      if (RESULT_ITEMS[cursor] === 'PLAY AGAIN') {
        this.startGame();
      } else {
        this.toTitle();
      }
    } else if (key === 'back') {
      this.toTitle();
    }
  }

  private saveName({ name, again }: Extract<Screen, { kind: 'nameEntry' }>): void {
    const final = cleanName(name);
    this.lastName = final;
    writeString(LAST_NAME_KEY, final);
    this.sfx.play('menuSelect');
    this.record(final, again);
  }

  /** For fingers, there is a box over the name to tap for the phone's keyboard. */
  private showNameField(): void {
    const screen = this.screen;
    const place = this.renderer?.placeOf('name');
    if (screen.kind !== 'nameEntry' || !place) {
      return;
    }
    if (!this.nameField) {
      this.nameField = new NameField(screen.name, (raw) => {
        const now = this.screen;
        if (now.kind === 'nameEntry') {
          const name = [...raw].filter(isNameCharacter).join('').toUpperCase().trimStart();
          this.screen = { ...now, name: name.slice(0, NAME_MAX_LENGTH) };
          this.sfx.play('type');
        }
      });
      this.root.appendChild(this.nameField.element);
    }
    const canvas = this.display.getBoundingClientRect();
    const root = this.root.getBoundingClientRect();
    const scale = canvas.width / this.layout.width;
    this.nameField.place({
      x: canvas.left - root.left + place.x * scale,
      y: canvas.top - root.top + place.y * scale,
      width: place.width * scale,
      height: place.height * scale,
    });
  }

  private nameKey(event: KeyboardEvent, entry: Extract<Screen, { kind: 'nameEntry' }>): boolean {
    const { name, again } = entry;
    // By touch, OK saves: there is no Enter, and no keyboard to type a space with.
    if (event.key === 'Enter' || (this.touch && event.code === 'Space')) {
      this.saveName(entry);
      return true;
    }
    if (event.key === 'Escape') {
      this.record(null, again);
      return true;
    }
    if (event.key === 'Backspace') {
      this.screen = { ...entry, name: name.slice(0, -1) };
      this.sfx.play('type');
      return true;
    }
    const dpad = this.touch ? menuKeyFor(event.code) : null;
    if (dpad === 'up' || dpad === 'down' || dpad === 'left' || dpad === 'right') {
      this.screen = { ...entry, name: spell(name, dpad) };
      this.sfx.play('type');
      return true;
    }
    if (isNameCharacter(event.key) && !event.ctrlKey && !event.metaKey && !event.altKey) {
      if (name.length < NAME_MAX_LENGTH && !(event.key === ' ' && name.length === 0)) {
        this.screen = { ...entry, name: name + event.key.toUpperCase() };
        this.sfx.play('type');
      }
      return true;
    }
    return false;
  }

  /** The LEVEL choice is kept in this browser, like the sound setting, for next time. */
  private setStartLevel(level: number): void {
    this.startLevel = level;
    writeString(START_LEVEL_KEY, String(level));
  }

  /** The GAME choice is kept in this browser too, and brings its own scores up beside it. */
  private setGameType(type: GameType): void {
    if (type === this.gameType) {
      return;
    }
    this.gameType = type;
    writeString(GAME_KEY, type);
    this.showScores();
    this.sfx.play('menuMove');
  }

  /** Moving onto a tune plays it from its beginning, and it is kept in this browser for next time. */
  private setMusicType(type: MusicType): void {
    if (type === this.musicType) {
      return;
    }
    this.musicType = type;
    writeString(MUSIC_KEY, type);
    this.playTune();
    this.sfx.play('menuMove');
  }

  /** Plays the chosen tune from its beginning, or nothing when it is OFF. */
  private playTune(): void {
    if (this.musicType === 'OFF') {
      this.music.stop();
    } else {
      this.music.play(TUNES[this.musicType]);
    }
  }

  /** At GO: a paused tune carries on where it was, and a new game's starts. */
  private startOrResumeTune(): void {
    if (this.music.playing) {
      this.music.resume();
    } else {
      this.playTune();
    }
  }

  private toggleMute(): void {
    this.sound.toggle();
    this.sfx.play('menuSelect');
  }

  // --- Input -------------------------------------------------------------------------

  private readonly onKeyDown = (event: KeyboardEvent): void => {
    // Keys pressed in the game are the game's: a host page never sees them.
    event.stopPropagation();
    if (event.target === this.nameField?.element) {
      // What is typed in the name's own box is its own business, but for these two.
      if (event.key !== 'Enter' && event.key !== 'Escape') {
        return;
      }
    } else {
      this.fingers = false;
    }
    if (isBrowserShortcut(event, this.isLive())) {
      return;
    }
    this.speaker.unlock();
    this.held.press(event.code);
    this.fresh.press(event.code, event.repeat);
    if (this.handleKeyDown(event)) {
      event.preventDefault();
    }
  };

  private handleKeyDown(event: KeyboardEvent): boolean {
    const screen = this.screen;
    const code = event.code;
    if (this.nowMs < this.inputGuardUntil) {
      return gameActionFor(code) !== null || menuKeyFor(code) !== null;
    }

    if (screen.kind === 'nameEntry') {
      // A turn key held from play into the name box would type a row of Xs.
      if (!this.fresh.counts(code, event.repeat)) {
        return true;
      }
      return this.nameKey(event, screen);
    }
    if (isMuteKey(code)) {
      if (!event.repeat) {
        this.toggleMute();
      }
      return true;
    }

    if (this.isLive()) {
      if (isPauseKey(code)) {
        if (!event.repeat) {
          this.pause();
        }
        return true;
      }
      const action = gameActionFor(code);
      if (action) {
        if (!event.repeat) {
          this.pressInGame(action);
        }
        return true;
      }
      return false;
    }

    const key = menuKeyFor(code) ?? (screen.kind === 'paused' && code === 'KeyP' ? 'back' : null);
    if (!key) {
      return false;
    }
    // A key held from play into a menu would run its cursor off to RESTART or QUIT.
    if (!this.fresh.counts(code, event.repeat)) {
      return true;
    }
    if (event.repeat && (key === 'confirm' || key === 'back')) {
      return true;
    }
    switch (screen.kind) {
      case 'title':
        this.titleKey(key, screen.cursor);
        break;
      case 'levels':
        this.levelsKey(key, screen);
        break;
      case 'paused':
        this.pausedKey(key, screen);
        break;
      case 'rocket': {
        const rocketKey = resultsKeyFor(code, this.touch);
        if (rocketKey === 'confirm' || rocketKey === 'back') {
          this.leaveRocket();
        }
        break;
      }
      case 'tally': {
        const tallyKey = resultsKeyFor(code, this.touch);
        if (tallyKey) {
          this.tallyKey(tallyKey, screen.elapsedMs);
        }
        break;
      }
      case 'twoPlayer':
        this.twoPlayerKey(key, screen);
        break;
      case 'round': {
        const roundKey = resultsKeyFor(code, this.touch);
        if (roundKey) {
          this.roundKey(roundKey, screen);
        }
        break;
      }
      case 'results': {
        const resultsKey = resultsKeyFor(code, this.touch);
        if (resultsKey) {
          this.menuAfter(resultsKey, screen.cursor, (cursor) => ({ ...screen, cursor }));
        }
        break;
      }
      default:
        break;
    }
    return true;
  }

  private pressInGame(action: GameAction): void {
    if (this.acceptsGameInput()) {
      this.game?.press(action);
      this.handleEvents(this.game?.drainEvents() ?? []);
    } else {
      // A hold or turn pressed during READY acts at GO, like one pressed during a clear.
      this.game?.pressLater(action);
    }
  }

  private readonly onKeyUp = (event: KeyboardEvent): void => {
    event.stopPropagation();
    this.held.release(event.code);
    this.fresh.release(event.code);
    const action = gameActionFor(event.code);
    if (action && this.game) {
      this.game.release(action);
    }
  };

  private readonly onPointerDown = (event: PointerEvent): void => {
    this.speaker.unlock();
    // The name's own box is tapped to type in it.
    if (event.target !== this.nameField?.element) {
      this.focus();
    }
    if (event.pointerType === 'mouse') {
      return;
    }
    this.fingers = true;
    const square = (this.display.getBoundingClientRect().width / this.layout.width) * CELL;
    const swipes = new Swipes(slideFor(square), (gesture) => this.onGesture(gesture));
    this.swipes.set(event.pointerId, swipes);
    swipes.start(event.clientX, event.clientY, event.timeStamp);
  };

  private readonly onPointerMove = (event: PointerEvent): void => {
    this.swipes.get(event.pointerId)?.move(event.clientX, event.clientY, event.timeStamp);
  };

  private readonly onPointerUp = (event: PointerEvent): void => {
    // A phone lets a page make a sound once a finger is lifted, and not before.
    this.speaker.unlock();
    this.swipes.get(event.pointerId)?.end(event.clientX, event.clientY, event.timeStamp);
    this.swipes.delete(event.pointerId);
  };

  private readonly onPointerCancel = (event: PointerEvent): void => {
    this.swipes.get(event.pointerId)?.cancel();
    this.swipes.delete(event.pointerId);
  };

  private get playedWith(): PlayedWith {
    return this.touch ? 'pad' : this.fingers ? 'fingers' : 'keys';
  }

  /** What a finger does: it plays the piece while there is one, and taps what is on the screen when there is not. */
  private onGesture(gesture: Gesture): void {
    if (gesture.type === 'faster' && !gesture.on) {
      this.game?.release('softDrop');
      return;
    }
    if (gesture.type === 'tap') {
      const box = this.display.getBoundingClientRect();
      const x = ((gesture.x - box.left) / box.width) * this.layout.width;
      const y = ((gesture.y - box.top) / box.height) * this.layout.height;
      const target = this.renderer?.targetAt(x, y) ?? null;
      if (!this.isLive()) {
        this.onTap(target);
      } else if (target?.kind === 'back') {
        this.pause();
      } else {
        this.pressInGame(x < this.layout.width / 2 ? 'rotateCCW' : 'rotateCW');
      }
      return;
    }
    if (!this.isLive()) {
      return;
    }
    switch (gesture.type) {
      case 'step': {
        const action = gesture.by < 0 ? 'left' : 'right';
        this.pressInGame(action);
        this.game?.release(action);
        break;
      }
      case 'drop':
        this.pressInGame('hardDrop');
        break;
      case 'faster':
        this.pressInGame('softDrop');
        break;
      case 'hold':
        this.pressInGame('hold');
        break;
    }
  }

  /** A tap on a menu chooses what it is on. */
  private onTap(target: Target | null): void {
    const screen = this.screen;
    if (this.nowMs < this.inputGuardUntil) {
      return;
    }
    if (screen.kind === 'tally') {
      this.tallyKey('confirm', screen.elapsedMs);
    } else if (screen.kind === 'round' && screen.cursor === null) {
      this.roundKey('confirm', screen);
    } else if (screen.kind === 'rocket') {
      this.leaveRocket();
    } else if (!target) {
      return;
    } else if (screen.kind === 'levels') {
      this.tapOnGrid(target, screen);
    } else if (screen.kind === 'twoPlayer') {
      this.tapTwoPlayer(target, screen);
    } else if (screen.kind === 'nameEntry') {
      if (target.kind === 'save') {
        this.saveName(screen);
      } else if (target.kind === 'skip') {
        this.record(null, screen.again);
      }
    } else if (target.kind !== 'item') {
      return;
    } else if (screen.kind === 'title') {
      this.screen = { kind: 'title', cursor: target.index };
      this.titleKey('confirm', target.index);
    } else if (screen.kind === 'paused') {
      this.pausedKey('confirm', { ...screen, cursor: target.index });
    } else if (screen.kind === 'results') {
      this.menuAfter('confirm', target.index, (cursor) => ({ ...screen, cursor }));
    } else if (screen.kind === 'round') {
      this.menuAfter('confirm', target.index, (cursor) => ({ ...screen, cursor }));
    }
  }

  private tapTwoPlayer(target: Target, screen: Extract<Screen, { kind: 'twoPlayer' }>): void {
    if (target.kind === 'back') {
      this.twoPlayerKey('back', screen);
    } else if (target.kind === 'choice') {
      const { on, at } = target;
      if (on === screen.on && at === this.chosen[on]) {
        this.twoPlayerKey('confirm', screen);
      } else {
        this.chooseTwoPlayer(on, { ...this.chosen, [on]: at });
      }
    }
  }

  /** A tap on a number moves there, and a tap on the one it is on goes on, as confirming does. */
  private tapOnGrid(target: Target, screen: Extract<Screen, { kind: 'levels' }>): void {
    if (target.kind === 'back') {
      this.levelsKey('back', screen);
    } else if (target.kind === 'grid') {
      const { on, at } = target;
      const chosen = on === 'level' ? screen.level : screen.height;
      if (on === screen.on && at === chosen) {
        this.levelsKey('confirm', screen);
      } else {
        this.chooseOnGrid(on, screen.type, at);
      }
    }
  }

  private readonly onFocusOut = (event: FocusEvent): void => {
    if (event.relatedTarget instanceof Node && this.root.contains(event.relatedTarget)) {
      return;
    }
    this.held.clear();
    this.fresh.clear();
    this.pause();
  };

  private readonly onVisibilityChange = (): void => {
    if (document.hidden) {
      this.held.clear();
      this.fresh.clear();
      this.pause();
      this.lastFrame = null;
    }
  };

  // --- Sizing -------------------------------------------------------------------------

  private readonly onWindowResize = (): void => this.resize();

  private resize(): void {
    const dpr = window.devicePixelRatio || 1;
    const width = this.root.clientWidth;
    const height = this.root.clientHeight;
    const { layout, scale } = chooseLayout(width * dpr, height > 0 ? height * dpr : Infinity);
    this.layout = layout;
    if (this.renderer) {
      this.renderer.layout = layout;
    }
    if (this.buffer.width !== layout.width || this.buffer.height !== layout.height) {
      this.buffer.width = layout.width;
      this.buffer.height = layout.height;
    }
    const deviceWidth = Math.round(layout.width * scale);
    const deviceHeight = Math.round(layout.height * scale);
    if (this.display.width !== deviceWidth || this.display.height !== deviceHeight) {
      this.display.width = deviceWidth;
      this.display.height = deviceHeight;
    }
    this.display.style.width = `${deviceWidth / dpr}px`;
    this.display.style.height = `${deviceHeight / dpr}px`;
    this.render();
  }
}

function readString(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeString(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Storage refused: the setting lasts this session only.
  }
}
