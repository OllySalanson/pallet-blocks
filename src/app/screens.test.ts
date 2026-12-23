import { describe, expect, it } from 'vitest';
import { CALLOUT_MS } from '../render/scene';
import {
  MAX_START_LEVEL,
  READY_MS,
  GRID_HEIGHTS,
  HEIGHT_COLUMNS,
  initialGameType,
  initialMusicType,
  initialOnGrid,
  initialStartLevel,
  moveOnGrid,
  moveTwoPlayer,
  TWO_PLAYER_CHOICES,
  nextGameType,
  nextMusicType,
  pauseOver,
  hasScoreToKeep,
  resumeFrom,
  stepEffectsClock,
  stepGameType,
  stepMusicType,
  titleItemsFor,
  type Screen,
} from './screens';

function pausedOver(screen: Screen) {
  const paused = pauseOver(screen);
  if (paused.kind !== 'paused') {
    throw new Error('expected the pause menu');
  }
  return paused;
}

describe('pausing and resuming', () => {
  it('opens the pause menu with RESUME chosen', () => {
    expect(pauseOver({ kind: 'playing' })).toMatchObject({ kind: 'paused', cursor: 0 });
  });

  it('resumes a game in play through READY and GO! again, so the piece waits while the board is read', () => {
    expect(resumeFrom(pausedOver({ kind: 'playing' }))).toEqual({ kind: 'ready', elapsedMs: 0 });
  });

  it('returns to READY where it left off when the pause came before GO', () => {
    const paused = pausedOver({ kind: 'ready', elapsedMs: 200 });
    expect(resumeFrom(paused)).toEqual({ kind: 'ready', elapsedMs: 200 });
  });

  it('returns to GO when the pause came while GO was up', () => {
    const paused = pausedOver({ kind: 'ready', elapsedMs: READY_MS + 100 });
    expect(resumeFrom(paused)).toEqual({ kind: 'ready', elapsedMs: READY_MS + 100 });
  });
});

describe('effects over a pause', () => {
  /** Plays out `frames` frames of `frameMs` on `screen`, from `effectsMs`. */
  function run(effectsMs: number, screen: Screen, frames: number, frameMs = 1000 / 60): number {
    let ms = effectsMs;
    for (let i = 0; i < frames; i += 1) {
      ms = stepEffectsClock(ms, screen, frameMs);
    }
    return ms;
  }

  it('keeps a callout raised just before a pause up, with its time left, after resuming', () => {
    const raisedAt = run(0, { kind: 'playing' }, 30);
    const paused = pausedOver({ kind: 'playing' });
    // A long pause: far longer than any callout stays up.
    const atResume = run(run(raisedAt, { kind: 'playing' }, 6), paused, 600);
    const afterResume = run(atResume, resumeFrom(paused), 6);
    expect(afterResume - raisedAt).toBeCloseTo(200);
    expect(afterResume - raisedAt).toBeLessThan(CALLOUT_MS);
  });

  it('lets a callout run out in play and through the countdown and game over', () => {
    for (const screen of [
      { kind: 'playing' },
      { kind: 'ready', elapsedMs: 0 },
      { kind: 'toppingOut', elapsedMs: 0 },
    ] as const) {
      expect(run(0, screen, 120)).toBeGreaterThan(CALLOUT_MS);
    }
  });
});

describe('the start level on opening', () => {
  it('starts on 1 in a browser that has never picked one', () => {
    expect(initialStartLevel(undefined, null)).toBe(1);
  });

  it('comes back on the level this browser last picked', () => {
    expect(initialStartLevel(undefined, '5')).toBe(5);
  });

  it('lets the host choose over the saved level', () => {
    expect(initialStartLevel(3, '5')).toBe(3);
  });

  it('ignores a saved level that is not a number, and clamps one out of range', () => {
    expect(initialStartLevel(undefined, '')).toBe(1);
    expect(initialStartLevel(undefined, 'five')).toBe(1);
    expect(initialStartLevel(undefined, '0')).toBe(1);
    expect(initialStartLevel(undefined, '99')).toBe(MAX_START_LEVEL);
    expect(initialStartLevel(undefined, '7.6')).toBe(7);
  });
});

describe('the choice of tune', () => {
  it('opens on the first tune, so a game is never silent until somebody finds the setting', () => {
    expect(initialMusicType(null)).toBe('A-TYPE');
    expect(initialMusicType('KAZOO')).toBe('A-TYPE');
  });

  it('comes back on the one this browser last picked', () => {
    expect(initialMusicType('C-TYPE')).toBe('C-TYPE');
    expect(initialMusicType('OFF')).toBe('OFF');
  });

  it('steps along the list and stops at its ends', () => {
    expect(stepMusicType('A-TYPE', 1)).toBe('B-TYPE');
    expect(stepMusicType('A-TYPE', -1)).toBe('A-TYPE');
    expect(stepMusicType('OFF', 1)).toBe('OFF');
  });

  it('goes round the whole list on a button that only confirms', () => {
    expect(nextMusicType('C-TYPE')).toBe('OFF');
    expect(nextMusicType('OFF')).toBe('A-TYPE');
  });
});

describe('QUIT and RESTART', () => {
  it('keep any score there is, and have nothing to keep before the first point', () => {
    expect(hasScoreToKeep(19_964)).toBe(true);
    expect(hasScoreToKeep(1)).toBe(true);
    expect(hasScoreToKeep(0)).toBe(false);
  });
});

describe('choosing the game', () => {
  it('opens on the long game, or the one this browser last picked', () => {
    expect(initialGameType(null)).toBe('MARATHON');
    expect(initialGameType('A-TYPE')).toBe('A-TYPE');
    expect(initialGameType('nonsense')).toBe('MARATHON');
  });

  it('stops at both ends of the list with the arrows, and goes round with ENTER', () => {
    expect(stepGameType('MARATHON', -1)).toBe('MARATHON');
    expect(stepGameType('MARATHON', 1)).toBe('A-TYPE');
    expect(stepGameType('A-TYPE', 1)).toBe('B-TYPE');
    expect(stepGameType('B-TYPE', 1)).toBe('2 PLAYER');
    expect(stepGameType('2 PLAYER', 1)).toBe('2 PLAYER');
    expect(nextGameType('2 PLAYER')).toBe('MARATHON');
  });

  it('puts PLAY first, and leaves the levels of A-TYPE and B-TYPE for their own screen', () => {
    expect(titleItemsFor('MARATHON', true)).toEqual(['play', 'game', 'level', 'music', 'sound', 'exit']);
    expect(titleItemsFor('A-TYPE', false)).toEqual(['play', 'game', 'music', 'sound']);
    expect(titleItemsFor('B-TYPE', false)).toEqual(['play', 'game', 'music', 'sound']);
    expect(titleItemsFor('2 PLAYER', false)).toEqual(['play', 'game', 'music', 'sound']);
  });

  it('keeps GAME in one place whichever game is chosen, so the cursor stays on it', () => {
    expect(titleItemsFor('A-TYPE', true).indexOf('game')).toBe(
      titleItemsFor('MARATHON', true).indexOf('game'),
    );
  });
});

describe('the grids of levels and heights', () => {
  it('moves along the numbers and from one row into the next', () => {
    expect(moveOnGrid(3, 'right')).toBe(4);
    expect(moveOnGrid(4, 'right')).toBe(5);
    expect(moveOnGrid(5, 'left')).toBe(4);
  });

  it('moves between the two rows of five', () => {
    expect(moveOnGrid(2, 'down')).toBe(7);
    expect(moveOnGrid(7, 'up')).toBe(2);
  });

  it('goes nowhere off its edges', () => {
    expect([
      moveOnGrid(0, 'left'),
      moveOnGrid(9, 'right'),
      moveOnGrid(4, 'up'),
      moveOnGrid(5, 'down'),
    ]).toEqual([0, 9, 4, 5]);
  });

  it('has the heights in two rows of three, 0 to 5', () => {
    const move = (at: number, key: 'up' | 'down' | 'right') =>
      moveOnGrid(at, key, HEIGHT_COLUMNS, GRID_HEIGHTS);
    expect([move(1, 'down'), move(4, 'up'), move(2, 'right'), move(5, 'right'), move(3, 'down')]).toEqual([
      4, 1, 3, 5, 3,
    ]);
  });

  it('opens on the number this browser last picked, else 0', () => {
    expect(initialOnGrid(null)).toBe(0);
    expect(initialOnGrid('7')).toBe(7);
    expect(initialOnGrid('5', GRID_HEIGHTS)).toBe(5);
    expect(initialOnGrid('6', GRID_HEIGHTS)).toBe(0);
    for (const saved of ['', '10', '-1', '2.5', 'x']) {
      expect(initialOnGrid(saved)).toBe(0);
    }
  });
});

describe('what is chosen for a game for two', () => {
  const chosen = { you: 1, blue: 4, pace: 2 };

  it('is a height for each and then how fast BLUE is', () => {
    expect(TWO_PLAYER_CHOICES).toEqual(['you', 'blue', 'pace']);
  });

  it('moves only what the keys are on', () => {
    expect(moveTwoPlayer(chosen, 'you', 'down', 5)).toEqual({ you: 4, blue: 4, pace: 2 });
    expect(moveTwoPlayer(chosen, 'blue', 'right', 5)).toEqual({ you: 1, blue: 5, pace: 2 });
    expect(moveTwoPlayer(chosen, 'pace', 'left', 5)).toEqual({ you: 1, blue: 4, pace: 1 });
  });

  it('has the five speeds in one row, or in two of three on a phone', () => {
    const move = (pace: number, key: 'up' | 'down' | 'right', columns: number) =>
      moveTwoPlayer({ ...chosen, pace }, 'pace', key, columns).pace;
    expect([move(2, 'down', 5), move(4, 'right', 5)]).toEqual([2, 4]);
    // There is nothing under the third.
    expect([move(0, 'down', 3), move(1, 'down', 3), move(2, 'down', 3), move(4, 'up', 3)]).toEqual([
      3, 4, 2, 1,
    ]);
  });
});
