import { describe, expect, it } from 'vitest';
import { BOARD_WIDTH, BUFFER_ROWS, VISIBLE_ROWS } from '../../src/core/board';
import { pieceCells, type Game, type GameAction } from '../../src/core/game';
import { seededRandom } from '../../src/core/random';
import { Round } from '../../src/core/versus';
import { Duel } from './player';

const ACTIONS: Readonly<Record<string, GameAction>> = {
  KeyC: 'hold',
  KeyX: 'rotateCW',
  KeyZ: 'rotateCCW',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  Space: 'hardDrop',
};
const PICTURE_MS = 1000 / 60;

/** The well as the film sees it: the stack, and the piece coming down. */
function onScreen(game: Game): string[] {
  const falling = new Set(game.piece ? pieceCells(game.piece).map(([x, y]) => `${x},${y}`) : []);
  return Array.from({ length: VISIBLE_ROWS }, (_, row) =>
    Array.from({ length: BOARD_WIDTH }, (_, x) => {
      const y = row + BUFFER_ROWS;
      return game.board.get(x, y) || falling.has(`${x},${y}`) ? '#' : '.';
    }).join(''),
  );
}

describe('the match the films play', () => {
  // Seeds 8 and 6 are the films in the pull request. Their players once moved
  // while a QUAD still held the game up, and lost the keys.
  it.each([
    { seed: 8, blueHeight: 0, pace: 2 },
    { seed: 6, blueHeight: 3, pace: 1 },
    { seed: 8, blueHeight: 3, pace: 1 },
  ])('never loses its place: seed $seed, BLUE at $blueHeight', ({ seed, blueHeight, pace }) => {
    const duel = new Duel(seed, 0, blueHeight);
    const round = new Round({ yourHeight: 0, blueHeight, pace, random: seededRandom(seed) });
    const run = (ms: number) => {
      for (let at = 0; at < ms; at += PICTURE_MS) {
        round.update(PICTURE_MS);
      }
    };
    let quads = 0;
    for (let piece = 1; !round.isOver; piece += 1) {
      for (const key of duel.keys()) {
        round.you.press(ACTIONS[key]!);
        run(25);
        round.you.release(ACTIONS[key]!);
        run(30);
      }
      quads = round.you.clears[3]!;
      let up: number | null = null;
      for (let waited = 0; up === null && !round.isOver; waited += 30) {
        expect(waited, `piece ${piece}`).toBeLessThan(5000);
        run(30);
        up = duel.follow(onScreen(round.you));
      }
    }
    expect(quads).toBeGreaterThan(0);
  });
});
