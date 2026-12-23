import { BOARD_WIDTH, Board } from './board';
import { PIECE_KINDS } from './pieces';
import type { Random } from './random';

/**
 * A board with `rows` rows of junk at the bottom of it: every cell is as likely
 * to be a block as not, and one in each row is always left empty, so that no
 * row starts out full.
 */
export function junkBoard(rows: number, random: Random): Board {
  const pick = (count: number) => Math.floor(random() * count);
  return Board.fromRows(
    Array.from({ length: rows }, () => {
      const gap = pick(BOARD_WIDTH);
      return Array.from({ length: BOARD_WIDTH }, (_, x) =>
        x === gap || random() < 0.5 ? '.' : PIECE_KINDS[pick(PIECE_KINDS.length)]!,
      ).join('');
    }),
  );
}
