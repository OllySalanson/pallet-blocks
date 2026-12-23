import { describe, expect, it } from 'vitest';
import { Board, BOARD_WIDTH } from './board';
import { Game } from './game';
import { seededRandom } from './random';
import { TWO_PLAYER } from './rules';
import { Match, PACES, Round, ROUNDS_TO_WIN, ROWS_SENT } from './versus';

const round = (options: Partial<ConstructorParameters<typeof Round>[0]> = {}) =>
  new Round({ yourHeight: 0, blueHeight: 0, pace: 0, random: seededRandom(5), ...options });

/** Says that `side` has cleared rows, without playing them. */
const clear = (side: Game, atOnce: number) => {
  side.clears[atOnce - 1]! += 1;
};
const greys = (game: Game) =>
  game.board.toRows().filter((row) => (row.match(/G/g)?.length ?? 0) === BOARD_WIDTH - 1);

/** Drops the piece where it is, which fills no row on a clear floor. */
const drop = (game: Game) => game.press('hardDrop');

describe('a game for two', () => {
  it('sends 0, 1, 2 and 4 rows for 1, 2, 3 and 4 at once', () => {
    expect(ROWS_SENT).toEqual([0, 1, 2, 4]);
    [1, 2, 3, 4].forEach((atOnce, i) => {
      const played = round();
      clear(played.blue, atOnce);
      played.update(1);
      drop(played.you);
      expect(greys(played.you)).toHaveLength(ROWS_SENT[i]!);
    });
  });

  it('brings them up when a piece sets and fills no row, all at once, and says so', () => {
    const played = round();
    clear(played.blue, 4);
    clear(played.blue, 2);
    played.update(1);
    expect(greys(played.you)).toHaveLength(0);
    played.you.drainEvents();
    drop(played.you);
    expect(greys(played.you)).toHaveLength(5);
    expect(played.you.drainEvents()).toContainEqual({ type: 'pushedUp', rows: 5 });
    drop(played.you);
    expect(greys(played.you)).toHaveLength(5);
  });

  it('holds them back while rows are being cleared', () => {
    const almost = Board.fromRows(['IIII......'.replace('......', 'JJ....')]);
    const game = new Game({ rules: TWO_PLAYER, board: almost, sequence: ['I', 'O'] });
    game.sendRows(1, 0);
    for (let i = 0; i < 6; i += 1) {
      game.press('right');
      game.release('right');
    }
    game.press('hardDrop');
    expect(game.phase).toBe('clearing');
    expect(greys(game)).toHaveLength(0);
  });

  it('has the gap in line all the way up, in the same column for both', () => {
    const played = round();
    const gaps = new Set<number>();
    for (let i = 0; i < 3; i += 1) {
      clear(played.blue, 4);
      clear(played.you, 3);
      played.update(1);
      drop(played.you);
      drop(played.blue);
    }
    for (const side of [played.you, played.blue]) {
      greys(side).forEach((row) => gaps.add(row.search(/[^G]/)));
    }
    expect(greys(played.you)).toHaveLength(12);
    expect(greys(played.blue)).toHaveLength(6);
    expect(gaps.size).toBe(1);
  });

  it('deals both the same pieces, and the same junk from the same height', () => {
    const played = round({ yourHeight: 3, blueHeight: 3 });
    expect(played.you.board.toRows()).toEqual(played.blue.board.toRows());
    expect(played.you.board.stackHeight()).toBe(6);
    expect([played.you.piece!.kind, ...played.you.preview]).toEqual([
      played.blue.piece!.kind,
      ...played.blue.preview,
    ]);
    const uneven = round({ yourHeight: 0, blueHeight: 5 });
    expect(uneven.you.board.isEmpty()).toBe(true);
    expect(uneven.blue.board.stackHeight()).toBe(10);
    expect(uneven.you.preview).toEqual(uneven.blue.preview);
  });

  it('is won by 30 rows, counted down, or by the other reaching the top', () => {
    expect(TWO_PLAYER.goalLines).toBe(30);
    expect(round().you.linesShown).toBe(30);
    const topped = round();
    while (!topped.you.isOver) {
      drop(topped.you);
    }
    expect(topped.winner).toBe('blue');

    const cleared = round();
    cleared.you.won = true;
    cleared.you.phase = 'over';
    expect(cleared.winner).toBe('you');

    cleared.blue.won = true;
    cleared.blue.phase = 'over';
    expect(cleared.winner).toBe('draw');
  });

  it('goes to the first to win four rounds, and a draw does not count', () => {
    const match = new Match();
    expect(ROUNDS_TO_WIN).toBe(4);
    for (const winner of ['you', 'draw', 'blue', 'you', 'you', 'draw'] as const) {
      match.record(winner);
    }
    expect(match.wins).toEqual({ you: 3, blue: 1 });
    expect(match.winner).toBeNull();
    match.record('you');
    expect(match.winner).toBe('you');
  });
});

describe('BLUE', () => {
  it('sets a piece every 1.7, 0.7, 0.25 and 0.1 seconds, and then one in every picture', () => {
    expect(PACES.map(({ ms }) => ms)).toEqual([1700, 700, 250, 100, 0]);
    PACES.forEach(({ ms }, pace) => {
      const played = round({ pace });
      const pieces = 4;
      for (let at = 0; at < Math.max(ms, 1000 / 60) * pieces + 1; at += 1000 / 60) {
        played.update(1000 / 60);
      }
      expect(played.blue.piecesPlaced).toBeGreaterThanOrEqual(pieces - 1);
      expect(played.blue.piecesPlaced).toBeLessThanOrEqual(pieces + 1);
    });
  });

  it('is no quicker on a quicker screen', () => {
    const played = round({ pace: 4 });
    for (let picture = 0; picture < 12; picture += 1) {
      played.update(1000 / 120);
    }
    expect(played.blue.piecesPlaced).toBe(6);
  });

  it('plays well enough to clear his 30 rows from any height', () => {
    for (const blueHeight of [0, 3]) {
      const played = round({ pace: 4, blueHeight });
      // The other side is left standing: this is about him clearing his own.
      played.you.sendRows = () => {};
      for (let at = 0; at < 120_000 && !played.winner; at += 1000 / 60) {
        played.update(1000 / 60);
      }
      expect(played.winner).toBe('blue');
      expect(played.blue.won).toBe(true);
    }
  });
});
