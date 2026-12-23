# Pallet Blocks

A falling-blocks puzzle game in handheld pixel art, made for the games console in
the house in [Escape from Pallet Town](https://github.com/OllySalanson/escape-from-pallet-town-web)
and just as playable on its own in a browser.

**Play it: <https://ollysalanson.github.io/pallet-blocks/>**

![Pallet Blocks mid-game: the well, the hold and next windows, and the score panel](docs/screenshot.png)

It is dressed as one of the console's own screens: cream windows with a
one-pixel frame over a banded slate-blue backdrop, lettered in the same Orange
Kid typeface, cut to one-bit pixels and scaled up by whole pixels so it stays
crisp. Every sound and every tune is synthesised in the browser: there are no
audio files.

## How to play

Pieces of four blocks fall into the well. Move and turn them so they fill whole
rows: a full row clears, and everything above it drops. The game ends when the
stack reaches the top.

- **Seven pieces, dealt in bags.** Every run of seven pieces holds one of each,
  in a shuffled order, so you are never starved of the piece you need for long.
  The next five are shown on the right.
- **Rows going stop the game for a moment**, longer the more rows go: 340 ms for
  one, 410 for two, 475 for three and 500 for four.
- **Turning with wall kicks.** A piece that cannot turn where it is tries a few
  nearby spots (off a wall, the floor or the stack) before giving up, so you can
  turn pieces into tight gaps.
- **Hold.** Put the current piece aside for later, or swap it with the one
  already held. Once per piece: press it again and the held piece shakes with a
  low knock.
- **Ghost.** An outline in the well shows where the piece will land.
- **Lock delay.** A piece that touches down has half a second before it locks.
  Moving or turning it resets that, up to 15 times per piece. A resting piece
  darkens as its time runs out, so you can see how long is left.
- **Levels.** Every 10 lines is a level (the LINES panel shows the count the
  next one comes at, such as 13/20), and each level falls faster, from one
  row a second at level 1 to a third of a second at level 5 and a tenth at level
  9; from level 19 a new piece lands on the stack the moment it appears. The
  speed changes the moment the level does, and keeps time even when the machine
  is busy and drawing few frames. You can start on any level from 1 to 15, and
  the game remembers the one you picked for next time.

### The four games

GAME on the title chooses between them, and the choice is kept in this browser.
A piece handles the same in all of them.

- **MARATHON** is the long game as it is played today, and everything above is
  about it.
- **A-TYPE** is the long game of the 1989 handheld: its speeds, its points, its
  long proud stop when rows go, and its levels, 0 to 9, on a grid of their own
  after PLAY. Each level keeps its own three best scores. Lose with 100,000
  points or more and a rocket goes up, a bigger one at 150,000 and the biggest at
  200,000, to Bizet's Toreador Song (unless MUSIC is OFF).
- **B-TYPE** is the 1989 handheld's other game: clear 25 rows. LINES counts down
  to nought, and the level never goes up. After the level comes HEIGHT, 0 to 5:
  how much junk to start over, two rows for each. There is no score until it is
  won. Then the rows are counted up one kind at a time, with the drops last,
  while the 1989 game's winning tune plays (Trepak, unless MUSIC is OFF). Each
  level and height keeps its own three best scores. Its speeds, points and stop
  are A-TYPE's.
- **2 PLAYER** is a match against BLUE, whom the game plays itself, as two
  handhelds and a cable did in 1989. Both are dealt the same pieces. A round goes
  to the first to clear 30 rows, or to whoever is left when the other reaches the
  top, and the match to the first to win four; a draw is not counted. Two, three
  and four rows at once push one, two and four up from the bottom of the other
  well, their gap always in the same column. They come up when a piece sets and
  fills no row. Each player's HIGH is how much junk they start over, to make it
  fair. The marks beside the well are how high BLUE is. He sets a piece every
  1.7, 0.7, 0.25 or 0.1 seconds, or, on INSANE, in every picture. The level stays
  at 0, there are no points, and the tune hurries once there are only
  six rows left to the top.

|                        | MARATHON                              | A-TYPE                                                                         |
| ---------------------- | ------------------------------------- | ------------------------------------------------------------------------------ |
| Levels to start on     | 1 to 15                               | 0 to 9                                                                         |
| One row falls in       | 1000 ms on level 1, 64 ms on level 10 | 887 ms on level 0, 184 ms on level 9, and never faster than 50 ms, on level 20 |
| The next level comes   | Every 10 rows                         | Every 10 rows, but started on level 5 the first comes at 60                    |
| 1 / 2 / 3 / 4 rows pay | 100 / 300 / 500 / 800 x the level     | 40 / 100 / 300 / 1200 x one more than the level                                |
| Spins, combos and such | Paid as below                         | Nothing over, and nothing said                                                 |
| Soft drop / hard drop  | 1 / 2 per row                         | 1 / 1 per row                                                                  |
| The stop when rows go  | 340 to 500 ms                         | 1557 ms: they flash three times and go, and the rows above land with a thud    |
| Most points            | No limit                              | 999,999                                                                        |

`src/core/rules.ts` holds all of it.

### Music

A tune plays the whole time, and MUSIC on the title chooses it. Moving onto one
plays it. The choice is kept in this browser.

| MUSIC  | The piece                                  | Who played it before                                                           |
| ------ | ------------------------------------------ | ------------------------------------------------------------------------------ |
| A-TYPE | Tchaikovsky, Dance of the Sugar Plum Fairy | The first tune of the 1989 living-room game                                    |
| B-TYPE | Tchaikovsky, Trepak                        | The American home computer version of 1988, and the 1989 handheld when you win |
| C-TYPE | Bach, Menuet from the French Suite No. 3   | The third tune of the 1989 handheld                                            |
| OFF    |                                            |                                                                                |

When the stack reaches the sixth row from the top, the tune starts again from
its beginning, faster: twice as fast for A-TYPE, half as fast again for the
others. When the stack is lower again, so is the speed. That is the 1989
living-room game's rule, checked each time a piece sets. The tune stops for a
pause and when you lose.

The composers' notes are nobody's property; the settings, in
`src/audio/tunes.ts`, are this game's own.

### Scoring

These are MARATHON's. Points for a clear, and the bonuses on it, are multiplied
by your current level.

| Clear                                                                      | Points                                  |
| -------------------------------------------------------------------------- | --------------------------------------- |
| Single / double / triple / quad (4 lines)                                  | 100 / 300 / 500 / 800                   |
| T-spin with no lines / single / double / triple                            | 400 / 800 / 1200 / 1600                 |
| T-spin mini with no lines / single / double                                | 100 / 200 / 400                         |
| Back-to-back (a quad or T-spin clear when the last line clear was one too) | x1.5                                    |
| Combo (clearing lines with consecutive pieces)                             | +50 per step of the combo               |
| Perfect clear (the well left empty)                                        | +800 / 1200 / 1800 / 2000 for 1-4 lines |
| Soft drop / hard drop                                                      | 1 / 2 per row (not multiplied)          |

A back-to-back quad that leaves the well empty earns a +3200 bonus instead of +2000.

A T-spin is a T piece turned into place so that three of the four corners
around its centre are filled; if only one of the two corners it points at is
filled, it is a mini, unless the turn needed the last and longest of its kicks.

Every clear is called out in the panel at the bottom left: what it was, any
back-to-back (`B2B x1.5`) or combo (`COMBO x2`) on it, and the points it
earned. The big ones (a quad, a T-spin that clears lines, a perfect clear) are
also lettered across the well with their points, and so is each new level
(`LEVEL UP!`), while the LEVEL row flashes and a jingle plays.

## Controls

| Key                 | Action             |
| ------------------- | ------------------ |
| Left / Right arrows | Move               |
| Down arrow          | Soft drop          |
| Space               | Hard drop          |
| Up arrow, X         | Turn clockwise     |
| Z, Ctrl             | Turn anticlockwise |
| C, Shift            | Hold               |
| Esc, P              | Pause / resume     |
| M                   | Sound on / off     |
| Arrows, Enter       | Menus              |

Holding left or right repeats after a short delay. The game pauses itself if it
loses keyboard focus or the tab is hidden. The pause hides the board, so play
comes back through READY and GO! before the piece moves again.

QUIT and RESTART keep the score. They end the game as losing does, with a name
for the board if it earned one, and RESTART then starts the next.

High scores are kept in this browser: the top 10 for MARATHON, and the top
three on each level for A-TYPE, and on each level and height for B-TYPE. When a score makes the table you
are asked for a name: Enter saves it, Esc skips and the score is not kept.

## Embedding

The game is also a small ES module that mounts into any element. This is how
Escape from Pallet Town hosts it on its console.

```ts
import { mountPalletBlocks } from 'pallet-blocks';

const game = mountPalletBlocks(document.getElementById('console')!, {
  playerName: 'OLLY',
  onGameOver: ({ score, lines, level }) => postToLeaderboard('pallet-blocks', score, lines, level),
});

// When the console closes:
game.destroy();
```

### Getting the module

Either of these works; the module is self-contained (the font is inlined) and
has no dependencies.

- **As a package**, pinned to a tag or commit. npm builds it on install:

  ```sh
  npm install github:OllySalanson/pallet-blocks#<tag-or-commit>
  ```

- **From GitHub Pages**, at
  `https://ollysalanson.github.io/pallet-blocks/lib/pallet-blocks.js`, with
  TypeScript declarations under `lib/types/`.

### `mountPalletBlocks(element, options?)`

Mounts the game into `element` and returns a handle. The game fills the
element, centres its 256x208 screen in it, and scales it up by the largest whole
number of device pixels that fits (so it is crisp at 125% and 150% display
scaling too). Give the element a size; if it has no height, the game sizes
itself from the width. `PALLET_BLOCKS_SIZE` exports the native resolution for
hosts that want to size a frame to fit, for example 768x624 for 3x.

In an element taller than it is wide, as a phone held upright is, the screen
takes the element's own shape and fills it, with the numbers along the top and
a well more than half as wide as the phone. It does this whenever that draws the
game bigger than the 256x208 screen would be.

| Option            | Type                                                | What it does                                                                                                                                                                                                                                                                                         |
| ----------------- | --------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `playerName`      | `string`                                            | Who is playing. Shown in the title bar; scores are recorded under this name and nobody is asked to type one. Cleaned to capitals, digits and `.!?'-`, at most 10 characters.                                                                                                                         |
| `onGameOver`      | `(result: GameOverResult) => void \| Promise<void>` | Called once at the end of every MARATHON, after any name entry. The points of A-TYPE and B-TYPE are not the same points, so their scores stay in this browser and the host is not told of them, nor of a match in 2 PLAYER. A game left by QUIT or RESTART has ended too, unless nothing was scored. |
| `loadLeaderboard` | `() => Promise<{ name: string; score: number }[]>`  | Optional. A shared leaderboard to show on MARATHON's title and results in place of this browser's own high scores. Called on mount, after each `onGameOver` settles (so a score you have just posted shows up, highlighted), and on returning to the title.                                          |
| `onExit`          | `() => void`                                        | Optional. Adds EXIT to the title menu (Esc on the title screen does the same) so the player can leave the console.                                                                                                                                                                                   |
| `startLevel`      | `number`                                            | The level the menu starts MARATHON on, 1 to 15. Default: the level this browser last picked, else 1.                                                                                                                                                                                                 |
| `muted`           | `boolean`                                           | Whether the sound is off, music and all, for a host with a sound setting of its own. Given at all, the host's setting is the one that counts, and this browser's own is neither read nor kept. The player can still change it with M, or SOUND on the title.                                         |
| `onMutedChange`   | `(muted: boolean) => void`                          | Called when the player turns the sound off or on in the game, so the host's own setting can follow.                                                                                                                                                                                                  |
| `musicVolume`     | `number`                                            | How loud the tunes are, for a host with a music setting of its own: 0 is no music, 1 the level they are written at, and up to 3 louder. Sound effects are not changed by it. Default 1.                                                                                                              |
| `storageKey`      | `string`                                            | localStorage key for this browser's high-score table. Default `pallet-blocks:high-scores:v1`.                                                                                                                                                                                                        |
| `autoFocus`       | `boolean`                                           | Take keyboard focus on mount. Default `true`.                                                                                                                                                                                                                                                        |
| `seed`            | `number`                                            | Deal every game from this seed, so the same pieces come in the same order. For practice, races and tests.                                                                                                                                                                                            |
| `touch`           | `boolean`                                           | Played by the host's touch pad, which presses the arrows from a d-pad, Space from OK, Esc from BACK and C from HOLD. See [Played by touch](#played-by-touch). Default `false`.                                                                                                                       |

`GameOverResult` is:

```ts
interface GameOverResult {
  score: number;
  lines: number;
  level: number;
  /** The name the score was recorded under: `playerName`, the name typed in, or null if none was asked for. */
  name: string | null;
  /** Time spent playing, not counting pauses. */
  durationMs: number;
}
```

An error thrown or rejected by `onGameOver` or `loadLeaderboard` is logged and
does not stop the game.

The handle has `pause()`, `resume()`, `restart()`, `focus()`, `setTouch(on)`, `setMuted(on)` and `destroy()`.
`destroy()` stops the loop, closes the audio, removes the canvas and every
listener, and leaves the element as it found it.

### Keyboard and focus

The game listens for keys on its own element (it sets `tabindex="0"` and focuses
itself on mount and on click), and stops every key event that happens inside it
from reaching the page, so a host's own controls do not fire while someone is
playing. When the element loses focus the game pauses.

### Played by touch

Fingers on the game itself always work, on its own page and inside a host:

| Finger              | In play                                        |
| ------------------- | ---------------------------------------------- |
| Slide left or right | The piece goes with it, a square at a time     |
| Tap right, tap left | Turn it right, turn it left                    |
| Flick down          | Drop                                           |
| Slide down          | Bring it down faster, until the finger lets up |
| Swipe up            | Hold                                           |

Menus and grids are tapped, PAUSE and BACK are in the title bar, and tapping
the box for a name brings up the phone's own keyboard. The gestures are read
by `src/app/swipes.ts`.

A host may also draw a pad of its own (Escape from Pallet Town's has a d-pad, OK, BACK and a HOLD button)
and presses the game's keys from it. With `touch` on:

- the help bar names those buttons (`UP TURN   OK DROP   BACK PAUSE`) rather
  than keys the player does not have, and asks for a tap when the game has lost
  focus;
- OK (Space) chooses on the GAME OVER results, as Enter does from a keyboard;
- a new high score's name is spelt with the d-pad, as an arcade cabinet takes
  initials: UP and DOWN turn the letter under the arrows, RIGHT starts the
  next one, LEFT takes one back, OK saves and BACK skips.

`setTouch(on)` changes it after mounting, for a host whose player picks up a
keyboard or puts it down mid-game.

### Demo

`embed.html` is a stand-in host: it mounts the game with a player name, keeps
its own leaderboard from `onGameOver`, and passes it back in through
`loadLeaderboard`. Run `npm run dev` and open `/embed.html`, or see it at
<https://ollysalanson.github.io/pallet-blocks/embed.html>.

## Development

Needs Node 20.19 or newer.

```sh
npm install
npm run dev        # the game at http://localhost:5173, the embed demo at /embed.html
npm test           # the rules: pieces, turning and kicks, the bag, clears, scoring, levels
npm run lint       # eslint and prettier
npm run typecheck
npm run build      # dist/ (the page) and dist-lib/ (the module and its types)
```

`?seed=123` on the page deals a repeatable game.

The code is in three layers:

- `src/core/` - the rules, with no knowledge of keys, pixels or sound. `Game`
  takes `press`/`release` and `update(dtMs)` and reports what happened as
  events. Everything here is unit tested.
- `src/render/` - the palette, the one-bit pixel font, and the scene renderer
  that draws a frame. `layout.ts` says where everything stands, at 256x208 or
  in a phone's shape.
- `src/app/` - screens, the keyboard, scores, scaling and the loop that ties
  them together; `src/audio/` is the sound effects and the music, which share
  one `Speaker`; `src/embed.ts` is the public API.

`tools/film/film.mjs` plays a seeded game with real key presses and films it at
real speed, with its sound: the comment at its top says how. GitHub's machines
make the films, so nobody's own computer has to: `.github/workflows/film.yml`
serves a branch beside an older commit, runs the lines it is given, and hands the
films back.

```sh
gh workflow run film.yml --ref my-branch -f before=main -f script='
film before "$BEFORE" seed=183 pieces=20
film after "$AFTER" seed=183 pieces=20'
gh run download <run id>
```

Pushing to `main` deploys the page and the module to GitHub Pages.

## Credits

Code under the [MIT licence](LICENSE). The typeface is Orange Kid by Ray
Larabie, public domain under CC0 (see [`src/assets/README.md`](src/assets/README.md)).
