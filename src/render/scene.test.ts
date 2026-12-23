import { LIFT_OFF_MS, ROCKET_MS, SMOKE_MS } from '../app/rocket';
import { A_TYPE, B_TYPE } from '../core/rules';
import { describe, expect, it } from 'vitest';
import { BUFFER_ROWS, VISIBLE_ROWS } from '../core/board';
import { tallLayout, WIDE } from './layout';
import {
  barButton,
  bestShown,
  FOCUS_HINT,
  fitName,
  formatScore,
  formatTime,
  helpFor,
  hintShown,
  holdShakeOffset,
  lockShade,
  NAME_FIELD_WIDTH,
  nameLine,
  piecesShown,
  RESULT_ROWS,
  rowOffset,
  spellLine,
  tableRows,
  titleRowColumns,
  TITLE_ROWS,
  topRowShown,
  TOUCH_FOCUS_HINT,
  flashingRows,
  gridBoxes,
  gridCell,
  resultStats,
  smokePuffs,
} from './scene';
import { TWO_PLAYER_CHOICES, type Screen } from '../app/screens';

describe('formatting', () => {
  it('groups score digits in threes', () => {
    expect(formatScore(0)).toBe('0');
    expect(formatScore(999)).toBe('999');
    expect(formatScore(1000)).toBe('1,000');
    expect(formatScore(1234567)).toBe('1,234,567');
  });

  it('prints minutes and seconds', () => {
    expect(formatTime(0)).toBe('0:00');
    expect(formatTime(61_500)).toBe('1:01');
    expect(formatTime(3_600_000)).toBe('60:00');
  });
});

describe('best score', () => {
  it('counts the score in play as soon as it passes the best', () => {
    expect(bestShown({ kind: 'playing' }, 100, 250)).toBe(250);
    expect(bestShown({ kind: 'playing' }, 300, 250)).toBe(300);
    expect(bestShown({ kind: 'nameEntry', name: '' }, 100, 250)).toBe(250);
  });

  it('shows only the saved best on the results, so a skipped score is not on show', () => {
    expect(bestShown({ kind: 'results', cursor: 0, rank: -1 }, 0, 174)).toBe(0);
    expect(bestShown({ kind: 'results', cursor: 0, rank: 0 }, 174, 174)).toBe(174);
  });

  it('does not give away a score that is still being counted', () => {
    expect(bestShown({ kind: 'tally', elapsedMs: 100 }, 100, 250)).toBe(100);
  });
});

describe('names in a table', () => {
  // Five pixels a letter, as a stand-in for the pixel font.
  const measure = (text: string) => text.length * 5;

  it('leaves a name that fits alone', () => {
    expect(fitName('OLLY', 20, measure)).toBe('OLLY');
  });

  it('cuts a long name short with a dot, so it never runs into the score', () => {
    const fitted = fitName('WWWWWWWWWW', 32, measure);
    expect(fitted).toBe('WWWWW.');
    expect(measure(fitted)).toBeLessThanOrEqual(32);
  });

  it('never leaves a space before the dot', () => {
    expect(fitName('ASH KETCHUM', 25, measure)).toBe('ASH.');
  });
});

describe('results table', () => {
  const table = Array.from({ length: 10 }, (_, i) => ({ name: `P${i + 1}`, score: 1000 - i * 100 }));

  it('shows the top rows with their places when the player is among them', () => {
    const rows = tableRows(table, 2, RESULT_ROWS);
    expect(rows.map((row) => row.rank)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(rows.filter((row) => row.mine).map((row) => row.entry.name)).toEqual(['P3']);
  });

  it('puts a player who placed below the top rows in the last row, with their own place', () => {
    const rows = tableRows(table, 8, RESULT_ROWS);
    expect(rows).toHaveLength(RESULT_ROWS);
    expect(rows.map((row) => row.rank)).toEqual([1, 2, 3, 4, 5, 9]);
    expect(rows[RESULT_ROWS - 1]).toEqual({ entry: table[8], rank: 9, mine: true });
  });

  it('shows just the top rows when the player did not make the table', () => {
    expect(tableRows(table, -1, RESULT_ROWS).map((row) => row.rank)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(tableRows([], -1, RESULT_ROWS)).toEqual([]);
  });
});

describe('title table', () => {
  const box = { x: 125, width: 110 };
  const table = Array.from({ length: 10 }, (_, i) => ({ name: `P${i + 1}`, score: 1000 - i * 100 }));

  it('numbers the top rows from 1', () => {
    expect(tableRows(table, -1, TITLE_ROWS).map((row) => row.rank)).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it('puts the rank before the name and keeps the name clear of the score', () => {
    const scoreWidth = 30;
    const columns = titleRowColumns(box, scoreWidth);
    expect(columns.rankRight).toBeGreaterThan(box.x);
    expect(columns.nameX).toBeGreaterThan(columns.rankRight);
    expect(columns.nameX + columns.nameWidth).toBeLessThan(columns.scoreRight - scoreWidth);
    expect(columns.scoreRight).toBeLessThan(box.x + box.width);
  });

  it('gives the name less room as the score grows', () => {
    expect(titleRowColumns(box, 40).nameWidth).toBe(titleRowColumns(box, 20).nameWidth - 20);
  });
});

describe('name entry', () => {
  const centre = 128;
  const left = centre - NAME_FIELD_WIDTH / 2;
  const right = left + NAME_FIELD_WIDTH - 1;
  // Gaps inside the one-pixel frame, before the first letter and after the caret.
  const gaps = (textWidth: number) => {
    const { textX, caretX } = nameLine(centre, textWidth);
    return { before: textX - (left + 1), after: right - 1 - caretX };
  };

  it('puts the caret in the middle of an empty box', () => {
    const { before, after } = gaps(0);
    expect(Math.abs(before - after)).toBeLessThanOrEqual(1);
  });

  it('keeps the caret clear of the frame for the widest name', () => {
    // Ten Ws is 79px in the pixel font, the widest name there can be.
    const { before, after } = gaps(79);
    expect(after).toBeGreaterThanOrEqual(6);
    expect(Math.abs(before - after)).toBeLessThanOrEqual(1);
  });

  it('leaves a gap between the last letter and the caret', () => {
    const { textX, caretX } = nameLine(centre, 20);
    expect(caretX - (textX + 20)).toBe(2);
  });

  it('spelt with the d-pad, points at the last letter of the name, centred in the box', () => {
    const { textX, letterX, letterWidth } = spellLine(centre, 21, 5);
    expect(textX).toBe(centre - 11);
    expect(letterX).toBe(textX + 16);
    expect(letterWidth).toBe(5);
  });

  it('spelt with the d-pad, points at the middle of an empty box, where the first letter comes', () => {
    const { letterX, letterWidth } = spellLine(centre, 0, 0);
    expect(Math.abs(letterX + letterWidth / 2 - centre)).toBeLessThanOrEqual(0.5);
    expect(letterWidth).toBeGreaterThan(0);
  });
});

describe('rows on screen', () => {
  it('draws the field rows top to bottom, a cell apart', () => {
    expect(rowOffset(BUFFER_ROWS)).toBe(0);
    expect(rowOffset(BUFFER_ROWS + VISIBLE_ROWS - 1)).toBe((VISIBLE_ROWS - 1) * 8);
  });

  it('shows the buffer row just above the field, where a high stack pushes a new piece', () => {
    expect(rowOffset(BUFFER_ROWS - 1)).toBe(-8);
  });

  it('keeps the rest of the buffer out of sight', () => {
    expect(rowOffset(BUFFER_ROWS - 2)).toBeNull();
    expect(rowOffset(0)).toBeNull();
  });

  it('leaves the row above the field out under the results window, so nothing pokes out above it', () => {
    expect(topRowShown({ kind: 'results', cursor: 0, rank: -1 })).toBe(BUFFER_ROWS);
    expect(topRowShown({ kind: 'playing' })).toBe(BUFFER_ROWS - 1);
    expect(topRowShown({ kind: 'toppingOut', elapsedMs: 0 })).toBe(BUFFER_ROWS - 1);
    expect(topRowShown({ kind: 'nameEntry', name: '' })).toBe(BUFFER_ROWS - 1);
  });
});

describe('pieces on show', () => {
  it('hides the stack, HOLD and the NEXT queue while paused, so a pause is no time to plan', () => {
    expect(piecesShown({ kind: 'paused', cursor: 0, readyElapsedMs: null })).toBe(false);
    expect(piecesShown({ kind: 'paused', cursor: 1, readyElapsedMs: 300 })).toBe(false);
  });

  it('shows them in play and once the game is over', () => {
    expect(piecesShown({ kind: 'ready', elapsedMs: 0 })).toBe(true);
    expect(piecesShown({ kind: 'playing' })).toBe(true);
    expect(piecesShown({ kind: 'toppingOut', elapsedMs: 0 })).toBe(true);
    expect(piecesShown({ kind: 'nameEntry', name: '' })).toBe(true);
    expect(piecesShown({ kind: 'results', cursor: 0, rank: -1 })).toBe(true);
  });
});

describe('help bar', () => {
  it('names the keys for the screen while the game has focus', () => {
    expect(helpFor({ kind: 'playing' }, 0, true)).toContain('HOLD');
    expect(helpFor({ kind: 'paused', cursor: 0, readyElapsedMs: null }, 0, true)).toContain('RESUME');
  });

  it('warns on name entry that Esc skips saving the score', () => {
    const help = helpFor({ kind: 'nameEntry', name: '' }, 0, true);
    expect(help).toContain('ENTER SAVE');
    expect(help).toContain('ESC SKIP');
  });

  it('says on the results that Esc goes to the title', () => {
    const help = helpFor({ kind: 'results', cursor: 0, rank: -1 }, 0, true);
    expect(help).toContain('ENTER SELECT');
    expect(help).toContain('ESC TITLE');
  });

  it('asks for a click on every screen once focus has gone to the host page', () => {
    expect(FOCUS_HINT).toBe('CLICK HERE TO PLAY');
    expect(helpFor({ kind: 'title', cursor: 0 }, 0, false)).toBe(FOCUS_HINT);
    expect(helpFor({ kind: 'paused', cursor: 0, readyElapsedMs: null }, 0, false)).toBe(FOCUS_HINT);
    expect(helpFor({ kind: 'results', cursor: 0, rank: -1 }, 0, false)).toBe(FOCUS_HINT);
    expect(helpFor({ kind: 'nameEntry', name: '' }, 0, false)).toBe(FOCUS_HINT);
  });
});

describe('help bar by touch', () => {
  const screens: Screen[] = [
    { kind: 'title', cursor: 0 },
    { kind: 'levels', type: 'A-TYPE', level: 0, height: null, on: 'level' },
    { kind: 'levels', type: 'B-TYPE', level: 0, height: 0, on: 'level' },
    { kind: 'levels', type: 'B-TYPE', level: 0, height: 0, on: 'height' },
    { kind: 'tally', elapsedMs: 0 },
    { kind: 'rocket', size: 1, elapsedMs: 0 },
    { kind: 'ready', elapsedMs: 0 },
    { kind: 'playing' },
    { kind: 'paused', cursor: 0, readyElapsedMs: null },
    { kind: 'nameEntry', name: '' },
    { kind: 'results', cursor: 0, rank: -1 },
    ...TWO_PLAYER_CHOICES.map((on): Screen => ({
      kind: 'twoPlayer',
      chosen: { you: 0, blue: 0, pace: 0 },
      on,
    })),
    { kind: 'round', winner: 'you', wins: { you: 1, blue: 0 }, cursor: null, elapsedMs: 0 },
    { kind: 'round', winner: 'you', wins: { you: 4, blue: 0 }, cursor: 0, elapsedMs: 0 },
  ];
  // Every word of the bar is a pad button or what it does, never a key the player does not have.
  const keyboardWords = /\b(ENTER|ESC|SPACE|ARROWS|SHIFT|CLICK|TYPE)\b|(^|\s)[A-Z](?=\s|$)/;

  it('names only the pad on every screen and every turn of the title', () => {
    // The keyboard's own bars are what it is looking for.
    expect(helpFor({ kind: 'playing' }, 0, true)).toMatch(keyboardWords);
    expect(helpFor({ kind: 'paused', cursor: 0, readyElapsedMs: null }, 0, true)).toMatch(keyboardWords);
    for (const screen of screens) {
      for (let nowMs = 0; nowMs < 20_000; nowMs += 1300) {
        const help = helpFor(screen, nowMs, true, 'pad');
        expect(help, `${screen.kind} at ${nowMs}`).not.toMatch(keyboardWords);
      }
    }
  });

  it('names no button there is not, played with fingers', () => {
    for (const screen of screens) {
      for (let nowMs = 0; nowMs < 20_000; nowMs += 1300) {
        const help = helpFor(screen, nowMs, true, 'fingers');
        expect(help, `${screen.kind} at ${nowMs}`).not.toMatch(
          /\b(ENTER|ESC|SPACE|ARROWS|SHIFT|CLICK|OK|D-PAD)\b/,
        );
      }
    }
  });

  it('has a button to pause with and one to go back from the grids', () => {
    expect(barButton({ kind: 'playing' })).toBe('PAUSE');
    expect(barButton({ kind: 'ready', elapsedMs: 0 })).toBe('PAUSE');
    expect(barButton({ kind: 'levels', type: 'A-TYPE', level: 0, height: null, on: 'level' })).toBe('BACK');
    expect(barButton({ kind: 'twoPlayer', chosen: { you: 0, blue: 0, pace: 0 }, on: 'pace' })).toBe('BACK');
    expect(barButton({ kind: 'title', cursor: 0 })).toBeNull();
  });

  it('says how a name is spelt, saved and skipped', () => {
    const help = helpFor({ kind: 'nameEntry', name: '' }, 0, true, 'pad');
    expect(help).toContain('D-PAD SPELL');
    expect(help).toContain('OK SAVE');
    expect(help).toContain('BACK SKIP');
  });

  it('says on the results that OK chooses and BACK goes to the title', () => {
    const help = helpFor({ kind: 'results', cursor: 0, rank: -1 }, 0, true, 'pad');
    expect(help).toContain('OK SELECT');
    expect(help).toContain('BACK TITLE');
  });

  it('asks for a tap once focus has gone', () => {
    expect(TOUCH_FOCUS_HINT).toBe('TAP HERE TO PLAY');
    for (const screen of screens) {
      expect(helpFor(screen, 0, false, 'pad')).toBe(TOUCH_FOCUS_HINT);
      expect(helpFor(screen, 0, false, 'fingers')).toBe(TOUCH_FOCUS_HINT);
    }
  });
});

describe('refused hold', () => {
  it('shakes the held piece both ways and then settles it back in place', () => {
    const offsets = Array.from({ length: 10 }, (_, i) => holdShakeOffset(i * 20));
    expect(offsets.some((dx) => dx < 0)).toBe(true);
    expect(offsets.some((dx) => dx > 0)).toBe(true);
    expect(offsets.every((dx) => Number.isInteger(dx) && Math.abs(dx) <= 2)).toBe(true);
    expect(holdShakeOffset(200)).toBe(0);
    expect(holdShakeOffset(10_000)).toBe(0);
  });
});

describe('lock delay shade', () => {
  it('leaves a piece with time to spare as it is', () => {
    expect(lockShade(0)).toBe(0);
    expect(lockShade(0.2)).toBe(0);
  });

  it('darkens a resting piece in steps as its lock comes', () => {
    const shades = [0.25, 0.5, 0.75].map(lockShade);
    for (let i = 1; i < shades.length; i += 1) {
      expect(shades[i]).toBeGreaterThan(shades[i - 1]!);
    }
    // Still clearly the piece's own colour at its darkest.
    expect(lockShade(1)).toBeLessThanOrEqual(0.5);
  });
});

describe("A-TYPE's full rows", () => {
  it("turn solid and come back three times, then go, at the 1989 handheld's times", () => {
    const looks: [number, string][] = [];
    for (let ms = 0; ms < 1557; ms += 1) {
      const look = flashingRows(ms);
      if (looks.at(-1)?.[1] !== look) {
        looks.push([ms, look]);
      }
    }
    expect(looks).toEqual([
      [0, 'blocks'],
      [34, 'solid'],
      [201, 'blocks'],
      [369, 'solid'],
      [536, 'blocks'],
      [704, 'solid'],
      [871, 'blocks'],
      [1039, 'gone'],
    ]);
  });
});

describe('the grids of levels and heights', () => {
  it('stand the levels in two rows of five, 0 to 4 over 5 to 9', () => {
    const { levels } = gridBoxes(WIDE, false);
    const cells = Array.from({ length: 10 }, (_, level) => gridCell(levels, 5, level, WIDE.levels.cell));
    expect(new Set(cells.slice(0, 5).map(({ y }) => y)).size).toBe(1);
    expect(cells.slice(5).map(({ x }) => x)).toEqual(cells.slice(0, 5).map(({ x }) => x));
    expect(cells[5]!.y).toBeGreaterThan(cells[0]!.y);
    expect(cells[1]!.x).toBe(cells[0]!.x + cells[0]!.width - 1);
  });

  it.each([WIDE, tallLayout(134, 218), tallLayout(146, 249)])(
    'are centred on a screen $width wide, one or both, hold their numbers and do not touch',
    (layout) => {
      const alone = gridBoxes(layout, false);
      expect(alone.heights).toBeNull();
      expect(alone.levels.x * 2 + alone.levels.width).toBe(layout.width);
      const { levels, heights } = gridBoxes(layout, true);
      expect(Math.abs(levels.x - (layout.width - (heights!.x + heights!.width)))).toBeLessThanOrEqual(1);
      expect(heights!.x).toBeGreaterThanOrEqual(levels.x + levels.width + 3);
      for (const [box, columns, count, cell] of [
        [alone.levels, 5, 10, layout.levels.cell],
        [levels, 5, 10, layout.both.cell],
        [heights!, 3, 6, layout.both.cell],
      ] as const) {
        const last = gridCell(box, columns, count - 1, cell);
        expect(gridCell(box, columns, 0, cell).x).toBeGreaterThan(box.x);
        expect(last.x + last.width).toBeLessThan(box.x + box.width);
        expect(last.y + last.height).toBeLessThan(box.y + box.height);
      }
    },
  );
});

describe('help that is too long for a phone', () => {
  const fits = (text: string) => text.length <= 22;

  it('is said a part or two at a time, and all of it in turn', () => {
    const said = new Set<string>();
    for (let nowMs = 0; nowMs < 10_000; nowMs += 100) {
      const page = hintShown('Z X TURN  C HOLD  SPACE DROP  P PAUSE', nowMs, fits);
      expect(fits(page)).toBe(true);
      said.add(page);
    }
    expect([...said]).toEqual(['Z X TURN   C HOLD', 'SPACE DROP   P PAUSE']);
  });

  it('is left alone where it fits', () => {
    expect(hintShown('TAP TURN   FLICK DROP', 5000, fits)).toBe('TAP TURN   FLICK DROP');
  });
});

describe('what the results say', () => {
  const game = { score: 1234, level: 9, height: 5, linesShown: 3 };

  it('is the score, level and lines of a game that goes on until it is lost', () => {
    expect(resultStats({ ...game, rules: A_TYPE, won: false })).toEqual([
      ['SCORE', '1,234'],
      ['LEVEL', '9'],
      ['LINES', '3'],
    ]);
  });

  it('is the score of B-TYPE when it is won, and how many lines were left when it is not', () => {
    expect(resultStats({ ...game, rules: B_TYPE, won: true }).map(([label]) => label)).toEqual([
      'SCORE',
      'LEVEL',
      'HEIGHT',
    ]);
    expect(resultStats({ ...game, rules: B_TYPE, won: false })).toEqual([
      ['LEVEL', '9'],
      ['HEIGHT', '5'],
      ['LINES', '3'],
    ]);
  });
});

describe("the smoke about a rocket's pad", () => {
  it('starts with the smoke, is thickest as the rocket goes, and has cleared before the end', () => {
    expect(smokePuffs(SMOKE_MS - 1)).toEqual([]);
    expect(smokePuffs(LIFT_OFF_MS).length).toBeGreaterThan(smokePuffs(SMOKE_MS + 500).length);
    expect(smokePuffs(ROCKET_MS)).toEqual([]);
  });

  it('stays on the screen', () => {
    for (let ms = 0; ms <= ROCKET_MS; ms += 50) {
      for (const { x, radius } of smokePuffs(ms)) {
        expect(Math.abs(x) + radius).toBeLessThan(128);
      }
    }
  });
});
