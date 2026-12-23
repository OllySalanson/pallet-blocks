import { BOARD_WIDTH } from './board';
import { Game } from './game';
import { junkBoard } from './junk';
import { bestMove, CAREFUL, playMove } from './placer';
import { seededRandom, type Random } from './random';
import { TWO_PLAYER } from './rules';

/** How many rows go up under the other player for one, two, three and four at once. */
export const ROWS_SENT = [0, 1, 2, 4] as const;

/** The first to win this many rounds wins. */
export const ROUNDS_TO_WIN = 4;

/** How long BLUE takes over each piece. At the last he sets one in every picture. */
export const PACES = [
  { name: 'EASY', ms: 1700 },
  { name: 'MEDIUM', ms: 700 },
  { name: 'HARD', ms: 250 },
  { name: 'V.HARD', ms: 100 },
  { name: 'INSANE', ms: 0 },
] as const;

/** A picture of a 60 Hz screen, or a hair less for the rounding. */
const PICTURE_MS = 1000 / 60 - 0.01;

export type Winner = 'you' | 'blue' | 'draw';

export interface RoundOptions {
  readonly yourHeight: number;
  readonly blueHeight: number;
  /** Which of `PACES` BLUE plays at. */
  readonly pace: number;
  readonly random?: Random;
}

/**
 * One round for two, as down the 1989 handheld's cable: both are dealt the same
 * pieces and, from the same height, the same junk. The rows one clears go up
 * under the other, their gap in the same column all round. BLUE plays himself.
 */
export class Round {
  readonly you: Game;
  readonly blue: Game;
  private readonly paceMs: number;
  /** Which column the gap is in, in every row that comes up. */
  readonly gap: number;
  private thinkingMs = 0;
  private readonly sent = { you: 0, blue: 0 };

  constructor({ yourHeight, blueHeight, pace, random = Math.random }: RoundOptions) {
    const seed = () => Math.floor(random() * 2 ** 31);
    const pieces = seed();
    const junk = seed();
    this.gap = Math.floor(random() * BOARD_WIDTH);
    const side = (height: number) =>
      new Game({
        rules: TWO_PLAYER,
        height,
        random: seededRandom(pieces),
        board: junkBoard(height * TWO_PLAYER.junkRowsPerHeight, seededRandom(junk)),
      });
    this.you = side(yourHeight);
    this.blue = side(blueHeight);
    // A quicker screen does not make him quicker.
    this.paceMs = Math.max(PACES[pace]!.ms, PICTURE_MS);
  }

  get isOver(): boolean {
    return this.winner !== null;
  }

  /** Who has won, or null while they play. Both at once is a draw, and does not count. */
  get winner(): Winner | null {
    const { you, blue } = this;
    if (!you.isOver && !blue.isOver) {
      return null;
    }
    const youWin = you.won || (blue.isOver && !blue.won);
    const blueWins = blue.won || (you.isOver && !you.won);
    return youWin === blueWins ? 'draw' : youWin ? 'you' : 'blue';
  }

  update(dtMs: number): void {
    if (this.winner) {
      return;
    }
    this.you.update(dtMs);
    this.blue.update(dtMs);
    if (this.blue.phase === 'falling') {
      this.thinkingMs += dtMs;
      if (this.thinkingMs >= this.paceMs) {
        this.thinkingMs = Math.min(this.thinkingMs - this.paceMs, this.paceMs);
        playMove(this.blue, bestMove(this.blue, true, CAREFUL));
      }
    }
    this.send('you', this.you, this.blue);
    this.send('blue', this.blue, this.you);
  }

  private send(from: 'you' | 'blue', by: Game, to: Game): void {
    const total = by.clears.reduce((sum, times, i) => sum + times * ROWS_SENT[i]!, 0);
    if (total > this.sent[from]) {
      to.sendRows(total - this.sent[from], this.gap);
      this.sent[from] = total;
    }
  }
}

/** The rounds each has won. */
export class Match {
  readonly wins = { you: 0, blue: 0 };

  record(winner: Winner): void {
    if (winner !== 'draw') {
      this.wins[winner] += 1;
    }
  }

  /** Who has won it, or null until one of them has four rounds. */
  get winner(): 'you' | 'blue' | null {
    return this.wins.you >= ROUNDS_TO_WIN ? 'you' : this.wins.blue >= ROUNDS_TO_WIN ? 'blue' : null;
  }
}
