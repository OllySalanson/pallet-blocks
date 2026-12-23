import { CREAM_LIT, FRAME, GOLD, RED, TITLE_RIM } from './palette';

export type Person = 'you' | 'blue';
/** Standing about, jumping for joy, or hanging his head. */
export type Pose = 'stand' | 'cheer' | 'mope';

/** What each letter of a person's picture is painted. A dot is left clear. */
export const PEOPLE_COLOURS: Readonly<Record<string, string>> = {
  k: FRAME,
  s: '#f0c49a',
  p: '#c98d63',
  w: CREAM_LIT,
  r: RED,
  R: '#7c1512',
  g: GOLD,
  h: '#8a5a2b',
  H: '#5d3a1b',
  b: TITLE_RIM,
  B: '#1c3768',
  v: '#6d4fa3',
  V: '#46307a',
  t: '#6f7f95',
};

/** Heads and bodies, sixteen across, put together for each pose. */
const HEADS: Readonly<Record<Person, { readonly up: readonly string[]; readonly down: readonly string[] }>> =
  {
    // A cap with a white front.
    you: {
      up: [
        '.....kkkkkk.....',
        '....krrrrrrk....',
        '...krrwwwwrrk...',
        '...krwwrrwwrk...',
        '...kkkkkkkkkk...',
        '..kRRRRRRRRRRk..',
        '...kkkkkkkkkk...',
        '...kHssssssHk...',
        '...kssksskssk...',
        '...kssksskssk...',
        '...kpssssssk....',
        '....kkppppkk....',
      ],
      down: [
        '................',
        '.....kkkkkk.....',
        '....krrrrrrk....',
        '...krrrwwrrrk...',
        '...krrwwwwrrk...',
        '...krwwrrwwrk...',
        '..kkkkkkkkkkkk..',
        '..kRRRRRRRRRRk..',
        '...kkkkkkkkkk...',
        '...kHssssssHk...',
        '...kpsksskspk...',
        '....kkppppkk....',
      ],
    },
    // Hair that stands on end.
    blue: {
      up: [
        '...k..kk..k.....',
        '..khkkhhkkhk.k..',
        '..khhhhhhhhhkhk.',
        '.kkhhhhhhhhhhhk.',
        '.khhhhhhhhhhhk..',
        '..khhHhhHhhHhhk.',
        '..kHhHssHsHhHk..',
        '...kHssssssHk...',
        '...kssksskssk...',
        '...kssksskssk...',
        '...kpssssssk....',
        '....kkppppkk....',
      ],
      down: [
        '................',
        '....k..kk..k....',
        '...khkkhhkkhk...',
        '..khhhhhhhhhhk..',
        '.kkhhhhhhhhhhkk.',
        '.khhhhhhhhhhhhk.',
        '..khhhHhhHhhhk..',
        '..kHhHhHHhHhHk..',
        '...kHHssssHHk...',
        '...kssssssssk...',
        '...kpsksskspk...',
        '....kkppppkk....',
      ],
    },
  };

/** `1` and `2` are a jacket and its shade, `3` and `4` the trousers and theirs, `5` the belt or the trim. */
const BODIES: Readonly<Record<Pose, readonly string[]>> = {
  stand: [
    '...k11w55w11k...',
    '..k111w55w111k..',
    '..k1k1w55w1k1k..',
    '..k2k1w55w1k2k..',
    '..kskk2552kksk..',
    '...k.k3333k.k...',
    '.....k3443k.....',
    '....k34kk43k....',
    '....kkkkkkkk....',
    '...kwwwkkwwwk...',
    '....kkk..kkk....',
  ],
  cheer: [
    'k11k11w55w11k11k',
    '.k2111w55w1112k.',
    '..k211w55w112k..',
    '...kk1w55w1kk...',
    '....k125521k....',
    '....k333333k....',
    '....k334433k....',
    '...k334kk433k...',
    '...k34k..k43k...',
    '..kwwk....kwwk..',
    '..kkk......kkk..',
  ],
  mope: [
    '....k1w55w1k....',
    '...k11w55w11k...',
    '..k1k1w55w1k1k..',
    '..k1k1w55w1k1k..',
    '..k2k125521k2k..',
    '..kskk3333kksk..',
    '...k.k3443k.k...',
    '....k34kk43k....',
    '....kkkkkkkk....',
    '...kwwwkkwwwk...',
    '....kkk..kkk....',
  ],
};

/** Hands go over the head when he jumps. */
const HANDS_UP: readonly string[] = [
  'kssk........kssk',
  'kssk........kssk',
  'k22k........k22k',
  'k11k........k11k',
  'k11k........k11k',
  'k11k........k11k',
];

const CLOTHES: Readonly<Record<Person, Readonly<Record<string, string>>>> = {
  you: { 1: 'r', 2: 'R', 3: 'b', 4: 'B', 5: 'w' },
  blue: { 1: 'v', 2: 'V', 3: 't', 4: 'B', 5: 'k' },
};

export const PERSON_WIDTH = 16;
export const PERSON_HEIGHT = 23;

/** A person's picture, a letter to a pixel. */
export function personPicture(person: Person, pose: Pose): readonly string[] {
  const head = [...HEADS[person][pose === 'mope' ? 'down' : 'up']];
  if (pose === 'cheer') {
    // The arms are behind the head.
    HANDS_UP.forEach((row, i) => {
      const y = head.length - HANDS_UP.length + i;
      head[y] = [...head[y]!].map((letter, x) => (letter === '.' ? row[x]! : letter)).join('');
    });
  }
  return [...head, ...BODIES[pose]].map((row) => row.replace(/[1-5]/g, (part) => CLOTHES[person][part]!));
}
