import { VISIBLE_ROWS } from './board';
import {
  HARD_DROP_POINTS_PER_CELL,
  SOFT_DROP_POINTS_PER_CELL,
  gravityMsPerRow,
  levelFor,
  lockPoints,
  nextLevelLines,
  type LockScoreInput,
} from './scoring';

/** The games on the title: today's long game, and the 1989 handheld's three: the long one, the one of 25 rows, and the one for two. */
export const GAME_TYPES = ['MARATHON', 'A-TYPE', 'B-TYPE', '2 PLAYER'] as const;
export type GameType = (typeof GAME_TYPES)[number];

/** Everything the games on the title do differently. How a piece handles is the same in all of them. */
export interface Rules {
  readonly type: GameType;
  /** The slowest level there is, and the first a game may start on. */
  readonly firstLevel: number;
  /** How long a piece takes to fall one row. */
  msPerRow(level: number): number;
  /** The level after clearing `lines`, having started on `startLevel`. */
  levelAfter(startLevel: number, lines: number): number;
  /** The line count the next level comes at, or null on the last level. */
  nextLevelAt(startLevel: number, lines: number): number | null;
  /** The stop when rows go, for one, two, three and four rows. */
  readonly clearMs: readonly number[];
  /** What full rows do in it: wipe away from the middle, or flash and go. */
  readonly clearLook: 'wipe' | 'flash';
  /** How far into the stop the rows above come down, or null when they come down as it ends. */
  readonly comeDownAtMs: number | null;
  /** Whether spins, clears in a row and an emptied well are told of, and paid. */
  readonly extras: boolean;
  /** What a piece setting is paid, all told. */
  points(input: LockScoreInput): number;
  /** What a drop is paid for each row it falls. */
  readonly softDropPoints: number;
  readonly hardDropPoints: number;
  readonly mostPoints: number;
  /** How many rows win the game, or null when it goes on until it is lost. */
  readonly goalLines: number | null;
  /** The most HEIGHT there is to choose, and how many rows of junk each one of it starts with. */
  readonly mostHeight: number;
  readonly junkRowsPerHeight: number;
  /** A stack this many rows high is in danger, and the tune hurries. */
  readonly dangerRows: number;
  /** Whether a rocket goes up for a great score when the game is lost. */
  readonly rockets: boolean;
}

/** The game as it is played today. */
export const MARATHON: Rules = {
  type: 'MARATHON',
  firstLevel: 1,
  msPerRow: gravityMsPerRow,
  levelAfter: levelFor,
  nextLevelAt: (_startLevel, lines) => nextLevelLines(lines),
  // The more rows go, the longer it is.
  clearMs: [340, 410, 475, 500],
  clearLook: 'wipe',
  comeDownAtMs: null,
  extras: true,
  points: lockPoints,
  softDropPoints: SOFT_DROP_POINTS_PER_CELL,
  hardDropPoints: HARD_DROP_POINTS_PER_CELL,
  mostPoints: Infinity,
  goalLines: null,
  mostHeight: 0,
  junkRowsPerHeight: 0,
  // The sixth row from the top.
  dangerRows: VISIBLE_ROWS - 5,
  rockets: false,
};

/** Some pictures of the 1989 handheld game's, in milliseconds. It drew 59.73 a second. */
export const handheldPictures = (pictures: number): number => (pictures * 1000) / 59.73;

/** The 1989 handheld's speeds: how many pictures a piece rests on each row, from level 0 to level 20. */
const HANDHELD_PICTURES_PER_ROW = [
  53, 49, 45, 41, 37, 33, 28, 22, 17, 11, 10, 9, 8, 7, 6, 6, 5, 5, 4, 4, 3,
] as const;
const HANDHELD_LAST_LEVEL = HANDHELD_PICTURES_PER_ROW.length - 1;
/** What one, two, three and four rows paid in 1989, for each level counting level 0 as one. */
const HANDHELD_ROW_POINTS = [0, 40, 100, 300, 1200] as const;

/** The long game as the 1989 handheld had it: its levels, speeds, points and long proud stop. */
export const A_TYPE: Rules = {
  type: 'A-TYPE',
  firstLevel: 0,
  msPerRow: (level) =>
    handheldPictures(HANDHELD_PICTURES_PER_ROW[Math.min(Math.max(level, 0), HANDHELD_LAST_LEVEL)]!),
  // Started on level 5, the first step up comes at 60 rows, and then one every ten.
  levelAfter: (startLevel, lines) =>
    Math.min(HANDHELD_LAST_LEVEL, Math.max(startLevel, Math.floor(lines / 10))),
  nextLevelAt: (startLevel, lines) => {
    const level = A_TYPE.levelAfter(startLevel, lines);
    return level === HANDHELD_LAST_LEVEL ? null : (level + 1) * 10;
  },
  // As long for one row as for four.
  clearMs: [93, 93, 93, 93].map(handheldPictures),
  clearLook: 'flash',
  comeDownAtMs: handheldPictures(75),
  extras: false,
  points: ({ lines, level }) => HANDHELD_ROW_POINTS[Math.min(lines, 4)]! * (level + 1),
  // The handheld had no drop in one press: it pays what holding DOWN all the way would.
  softDropPoints: 1,
  hardDropPoints: 1,
  mostPoints: 999_999,
  goalLines: null,
  mostHeight: 0,
  junkRowsPerHeight: 0,
  dangerRows: VISIBLE_ROWS - 5,
  rockets: true,
};

/**
 * The 1989 handheld's other game: 25 rows to clear, on a level that never goes
 * up, over as many rows of junk as the player asks for. Its points are the same,
 * but they are counted up only when it is won.
 */
export const B_TYPE: Rules = {
  ...A_TYPE,
  type: 'B-TYPE',
  levelAfter: (startLevel) => startLevel,
  nextLevelAt: () => null,
  goalLines: 25,
  mostHeight: 5,
  junkRowsPerHeight: 2,
  rockets: false,
};

/**
 * The 1989 handheld's game for two: 30 rows win a round, if the other player
 * has not reached the top by then. It has no score. Each picks a height to
 * start from, as in B-TYPE.
 */
export const TWO_PLAYER: Rules = {
  ...B_TYPE,
  type: '2 PLAYER',
  goalLines: 30,
  points: () => 0,
  softDropPoints: 0,
  hardDropPoints: 0,
  // The handheld's was 12 rows of its 18: six from the top.
  dangerRows: VISIBLE_ROWS - 6,
};

export const RULES: Readonly<Record<GameType, Rules>> = {
  MARATHON,
  'A-TYPE': A_TYPE,
  'B-TYPE': B_TYPE,
  '2 PLAYER': TWO_PLAYER,
};
