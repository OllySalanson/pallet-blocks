import { describe, expect, it } from 'vitest';
import { NAME_MAX_LENGTH, cleanName, isNameCharacter } from './highScores';
import { SPELL_LETTERS, spell } from './spell';

describe('spelling a name with a d-pad', () => {
  it('turns the last letter through the alphabet with UP and back with DOWN', () => {
    expect(spell('PIP', 'up')).toBe('PIQ');
    expect(spell('PIQ', 'down')).toBe('PIP');
  });

  it('wraps at both ends of the letters', () => {
    expect(spell('A', 'down')).toBe('-');
    expect(spell('-', 'up')).toBe('A');
  });

  it('starts a name with no letters at A going up, and at the last letter going down', () => {
    expect(spell('', 'up')).toBe('A');
    expect(spell('', 'down')).toBe('-');
  });

  it('starts a new letter at A with RIGHT, up to the longest name', () => {
    expect(spell('', 'right')).toBe('A');
    expect(spell('ASH', 'right')).toBe('ASHA');
    const longest = 'A'.repeat(NAME_MAX_LENGTH);
    expect(spell(longest, 'right')).toBe(longest);
  });

  it('takes the last letter back with LEFT', () => {
    expect(spell('ASH', 'left')).toBe('AS');
    expect(spell('A', 'left')).toBe('');
    expect(spell('', 'left')).toBe('');
  });

  it('only ever spells what a typed name may hold, and keeps it through cleaning', () => {
    for (const letter of SPELL_LETTERS) {
      expect(isNameCharacter(letter)).toBe(true);
      expect(cleanName(`A${letter}`)).toBe(`A${letter}`);
    }
    expect(new Set(SPELL_LETTERS).size).toBe(SPELL_LETTERS.length);
  });
});
