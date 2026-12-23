import { describe, expect, it } from 'vitest';
import { BOARD_HEIGHT, Board } from './board';
import { Game, type GameOptions } from './game';
import { seededRandom } from './random';
import { A_TYPE, B_TYPE, MARATHON } from './rules';

const plain = { spin: 'none', combo: 0, backToBack: false, perfectClear: false } as const;

const aType = (options: GameOptions = {}) => new Game({ rules: A_TYPE, random: seededRandom(1), ...options });

const eventTypes = (game: Game) => game.drainEvents().map((event) => event.type);

const bottom = (...rows: string[]) => Board.fromRows(rows);

/** A game whose first piece has just filled `rows` rows at the right-hand wall, under a lone block. */
function filled(rows: number, options: GameOptions = {}): Game {
  const game = aType({
    sequence: ['I', 'O'],
    board: bottom('#.........', ...Array.from({ length: rows }, () => '#########.')),
    ...options,
  });
  game.press('rotateCW');
  for (let i = 0; i < 5; i += 1) {
    game.press('right');
    game.release('right');
  }
  game.press('hardDrop');
  return game;
}

/** Whether the lone block that was above the rows is on the floor. */
const isDown = (game: Game) =>
  game.board.isBlocked(0, BOARD_HEIGHT - 1) && !game.board.isBlocked(1, BOARD_HEIGHT - 1);

describe('A-TYPE, as the 1989 handheld had it', () => {
  it('falls at its speeds, from 887 ms a row on level 0 to 50 on level 20', () => {
    const ms = Array.from({ length: 21 }, (_, level) => Math.round(A_TYPE.msPerRow(level)));
    expect(ms.slice(0, 10)).toEqual([887, 820, 753, 686, 619, 552, 469, 368, 285, 184]);
    expect(ms.slice(10)).toEqual([167, 151, 134, 117, 100, 100, 84, 84, 67, 67, 50]);
    expect(A_TYPE.msPerRow(25)).toBe(A_TYPE.msPerRow(20));
  });

  it('pays 40, 100, 300 and 1200 for one to four rows, and more the higher the level', () => {
    const paid = (level: number) => [0, 1, 2, 3, 4].map((lines) => A_TYPE.points({ ...plain, lines, level }));
    expect(paid(0)).toEqual([0, 40, 100, 300, 1200]);
    expect(paid(9)).toEqual([0, 400, 1000, 3000, 12000]);
  });

  it('goes up a level every ten rows, but not before the rows its first level stands for', () => {
    expect([0, 9, 10, 29].map((lines) => A_TYPE.levelAfter(0, lines))).toEqual([0, 0, 1, 2]);
    expect([0, 50, 59, 60, 70].map((lines) => A_TYPE.levelAfter(5, lines))).toEqual([5, 5, 5, 6, 7]);
    expect([A_TYPE.nextLevelAt(5, 0), A_TYPE.nextLevelAt(5, 59), A_TYPE.nextLevelAt(5, 60)]).toEqual([
      60, 60, 70,
    ]);
  });

  it('gets no faster after level 20', () => {
    expect(A_TYPE.levelAfter(0, 500)).toBe(20);
    expect(A_TYPE.nextLevelAt(0, 200)).toBeNull();
  });

  it('starts on level 0 or higher', () => {
    expect(aType().level).toBe(0);
    expect(aType({ startLevel: 7 }).level).toBe(7);
    expect(aType({ startLevel: -1 }).level).toBe(0);
  });

  it.each([1, 2, 3, 4])('stops for 1557 ms when %i go, and the rows above come down at 1256', (rows) => {
    const game = filled(rows);
    expect(game.clearingRows).toHaveLength(rows);
    game.drainEvents();
    game.update(1255);
    expect(isDown(game)).toBe(false);
    expect(eventTypes(game)).toEqual([]);
    game.update(2);
    expect(isDown(game)).toBe(true);
    expect(eventTypes(game)).toEqual(['comeDown']);
    game.update(299);
    expect(game.phase).toBe('clearing');
    game.update(2);
    expect(game.phase).toBe('falling');
    expect(eventTypes(game)).toEqual(['spawn']);
    expect(game.lines).toBe(rows);
  });

  it('pays a point for each row a piece is dropped, held DOWN or in one press', () => {
    const dropped = aType({ sequence: ['O'] });
    const rows = dropped.ghostY()! - dropped.piece!.y;
    dropped.press('hardDrop');
    expect(dropped.score).toBe(rows);

    const pulled = aType({ sequence: ['O'] });
    pulled.press('softDrop');
    pulled.update(2000);
    expect(pulled.score).toBeGreaterThanOrEqual(rows);
  });

  it('pays nothing over for four after four, for clears in a row or for an empty well, and says nothing of them', () => {
    const game = filled(4, {
      board: bottom(...Array.from({ length: 8 }, () => '#########.')),
      sequence: ['I', 'I'],
    });
    const locks = game.drainEvents().filter((event) => event.type === 'lock');
    game.update(1600);
    game.press('rotateCW');
    for (let i = 0; i < 5; i += 1) {
      game.press('right');
      game.release('right');
    }
    game.press('hardDrop');
    locks.push(...game.drainEvents().filter((event) => event.type === 'lock'));
    expect(locks).toHaveLength(2);
    for (const lock of locks) {
      expect(lock).toMatchObject({
        lines: 4,
        points: 1200,
        combo: -1,
        backToBack: false,
        perfectClear: false,
      });
    }
  });

  it('counts no further than 999,999', () => {
    const game = aType({ sequence: ['O'] });
    game.score = 999_998;
    game.press('hardDrop');
    expect(game.score).toBe(999_999);
  });
});

describe('B-TYPE, as the 1989 handheld had it', () => {
  /** One row short of `gone` rows cleared, with a full one a drop away. */
  const oneFrom = (gone: number) => {
    const game = filled(1, { rules: B_TYPE, startLevel: 9, height: 2 });
    game.lines = gone;
    return game;
  };

  it('has two rows of junk for each height, 0 to 5, and no more', () => {
    const highest = (height: number) =>
      Math.max(
        ...Array.from({ length: 20 }, (_, seed) =>
          new Game({ rules: B_TYPE, height, random: seededRandom(seed) }).board.stackHeight(),
        ),
      );
    expect([0, 1, 2, 3, 4, 5, 6].map(highest)).toEqual([0, 2, 4, 6, 8, 10, 10]);
  });

  it('has no junk in the other games, and deals them as it did', () => {
    for (const rules of [MARATHON, A_TYPE]) {
      const game = new Game({ rules, height: 5, random: seededRandom(3) });
      expect(game.height).toBe(0);
      expect(game.board.isEmpty()).toBe(true);
    }
  });

  it('counts down from 25, and stays on the level it began on', () => {
    const game = filled(4, { rules: B_TYPE, startLevel: 3 });
    expect(game.linesShown).toBe(21);
    game.lines = 24;
    expect(game.linesShown).toBe(1);
    expect([0, 10, 24, 25].map((lines) => B_TYPE.levelAfter(3, lines))).toEqual([3, 3, 3, 3]);
    expect(B_TYPE.nextLevelAt(3, 0)).toBeNull();
  });

  it('has the speeds, points and stop of A-TYPE', () => {
    expect(B_TYPE.msPerRow(9)).toBe(A_TYPE.msPerRow(9));
    expect(B_TYPE.points({ lines: 4, level: 9, ...plain })).toBe(12_000);
    expect(B_TYPE.clearMs).toEqual(A_TYPE.clearMs);
  });

  it('is won when the 25th row has gone, once the stop for it is over', () => {
    const game = oneFrom(25);
    game.drainEvents();
    game.update(1500);
    expect(game.won).toBe(false);
    game.update(100);
    expect(game.won).toBe(true);
    expect(game.isOver).toBe(true);
    expect(game.piece).toBeNull();
    expect(eventTypes(game)).toEqual(['comeDown', 'won']);
  });

  it('is not won at 24, and is won by more than 25', () => {
    const short = oneFrom(24);
    short.update(1600);
    expect(short.won).toBe(false);
    expect(short.isOver).toBe(false);
    const over = oneFrom(28);
    over.update(1600);
    expect(over.won).toBe(true);
    expect(over.linesShown).toBe(0);
  });

  it('has no score until it is won, and then that of its rows and drops', () => {
    const game = filled(3, { rules: B_TYPE, startLevel: 1 });
    expect(game.scoreCounts).toBe(false);
    expect(game.clears).toEqual([0, 0, 1, 0]);
    expect(game.dropPoints).toBeGreaterThan(0);
    expect(game.score).toBe(600 + game.dropPoints);
    game.lines = 25;
    game.update(1600);
    expect(game.scoreCounts).toBe(true);
    expect(aType().scoreCounts).toBe(true);
  });
});

describe('the long game of today', () => {
  it('keeps its speeds, points and stops', () => {
    expect(Math.round(MARATHON.msPerRow(1))).toBe(1000);
    expect([1, 2, 3, 4].map((lines) => MARATHON.points({ ...plain, lines, level: 1 }))).toEqual([
      100, 300, 500, 800,
    ]);
    expect(MARATHON.clearMs).toEqual([340, 410, 475, 500]);
  });
});
