import { describe, expect, it } from 'vitest';
import { PEOPLE_COLOURS, PERSON_HEIGHT, PERSON_WIDTH, personPicture, type Person, type Pose } from './people';

const PEOPLE: readonly Person[] = ['you', 'blue'];
const POSES: readonly Pose[] = ['stand', 'cheer', 'mope'];

describe('the two of them', () => {
  it.each(PEOPLE.flatMap((person) => POSES.map((pose) => [person, pose] as const)))(
    'has a whole picture of %s to %s',
    (person, pose) => {
      const picture = personPicture(person, pose);
      expect(picture).toHaveLength(PERSON_HEIGHT);
      for (const row of picture) {
        expect(row).toHaveLength(PERSON_WIDTH);
        expect([...row].every((letter) => letter === '.' || letter in PEOPLE_COLOURS)).toBe(true);
      }
    },
  );

  it('has each of them different in every pose', () => {
    const all = PEOPLE.flatMap((person) => POSES.map((pose) => personPicture(person, pose).join()));
    expect(new Set(all).size).toBe(6);
  });
});
