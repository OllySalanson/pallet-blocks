import { describe, expect, it } from 'vitest';
import { layOut, MUSIC_TYPES, readNote, ROCKET_TUNE, TUNES, type VoiceName } from './tunes';

const names = MUSIC_TYPES.filter((type) => type !== 'OFF');
/** Every tune there is, the rocket's too. */
const all = [...names.map((name) => [name, TUNES[name]] as const), ['the rocket', ROCKET_TUNE] as const];
const voices: readonly VoiceName[] = ['lead', 'harmony', 'bass', 'drums'];

const barsOf = (voice: string) => voice.split('|').map((bar) => bar.trim().split(/\s+/).map(readNote));

describe('the tunes', () => {
  it('offers three and OFF, the first of them unless another is picked', () => {
    expect(MUSIC_TYPES).toEqual(['A-TYPE', 'B-TYPE', 'C-TYPE', 'OFF']);
  });

  it.each(all)('%s fills every bar of every voice exactly', (_name, tune) => {
    for (const voice of voices) {
      const lengths = barsOf(tune.voices[voice]).map((bar) => bar.reduce((sum, note) => sum + note.steps, 0));
      expect(
        lengths.map((length, i) => [i + 1, length]).filter(([, length]) => length !== tune.barSteps),
      ).toEqual([]);
    }
  });

  it.each(all)('%s has all its voices come round together', (_name, tune) => {
    const counts = voices.map((voice) => barsOf(tune.voices[voice]).length);
    expect(new Set(counts).size).toBe(1);
  });

  it.each(all)('%s stays where a small speaker can play it', (_name, tune) => {
    for (const step of layOut(tune)) {
      for (const { sound } of step) {
        if (typeof sound === 'number') {
          // From the D two octaves below middle C to the C two above.
          expect(sound).toBeGreaterThanOrEqual(38);
          expect(sound).toBeLessThanOrEqual(84);
        }
      }
    }
  });

  it('hurries as the 1989 living-room game does: twice as fast for the first tune, half as fast again for the others', () => {
    expect(names.map((name) => TUNES[name].dangerRate)).toEqual([2, 1.5, 1.5]);
  });
});

describe('written notes', () => {
  it('reads a pitch, a sharp, an octave and a length', () => {
    expect(readNote('a4')).toEqual({ sound: 69, steps: 1 });
    expect(readNote('c#5:3')).toEqual({ sound: 73, steps: 3 });
    expect(readNote('-:12')).toEqual({ sound: null, steps: 12 });
    expect(readNote('k:2')).toEqual({ sound: 'k', steps: 2 });
  });

  it('refuses anything else', () => {
    expect(() => readNote('h5')).toThrow('not a note: h5');
    expect(() => readNote('a4:')).toThrow('not a note: a4:');
  });
});
