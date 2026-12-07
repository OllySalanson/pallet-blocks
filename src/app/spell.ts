import { NAME_MAX_LENGTH } from './highScores';

/**
 * Every letter a name can be spelt from with a d-pad, in the order UP turns
 * through them: the alphabet, the digits, then the marks a typed name may
 * have. A space is left out: it can only sit between two letters, and
 * `cleanName` would close up a space spelt at either end.
 */
export const SPELL_LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.!?'-";

export type SpellKey = 'up' | 'down' | 'left' | 'right';

/**
 * A name spelt with a d-pad, as an arcade cabinet takes initials: UP and DOWN
 * turn the last letter through `SPELL_LETTERS` (wrapping at both ends), RIGHT
 * starts a new letter at A, and LEFT takes the last one back. A name with no
 * letters yet starts at A going up and at the end of the list going down.
 * Played by touch there is no keyboard to type with, so this is how a name
 * gets onto the table.
 */
export function spell(name: string, key: SpellKey): string {
  if (key === 'left') {
    return name.slice(0, -1);
  }
  if (key === 'right') {
    return name.length < NAME_MAX_LENGTH ? `${name}A` : name;
  }
  const by = key === 'up' ? 1 : -1;
  const last = SPELL_LETTERS.indexOf(name.slice(-1));
  if (name.length === 0 || last < 0) {
    const first = SPELL_LETTERS[by > 0 ? 0 : SPELL_LETTERS.length - 1]!;
    return name.length === 0 ? first : `${name.slice(0, -1)}${first}`;
  }
  const next = (last + by + SPELL_LETTERS.length) % SPELL_LETTERS.length;
  return `${name.slice(0, -1)}${SPELL_LETTERS[next]!}`;
}
