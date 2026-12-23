/**
 * Films the game being played, at real speed and with its sound.
 *
 *   npx vite --port 5391 &
 *   node tools/film/film.mjs http://localhost:5391/ out.webm [key=value ...]
 *
 * Needs a Chromium listening for its debugger, at $CHROME_URL. The game is
 * played by real key presses, planned by `player.ts` from the seed:
 *
 *   seed=7 pieces=40 high=15   the game (`plan`)
 *   music=B-TYPE level=1       what the title is set to
 *   game=B-TYPE junk=5         the game to play, from the level and the height its grids are then set to
 *   game="2 PLAYER"            you=0 blue=3 pace=1 are what its three grids are set to, and rounds=2 how many to play
 *   width=768 height=624       the size of the page; dpr=2 for a phone's screen
 *   plan=http://...            the server to plan on, when filming an older copy
 *   touch=1                    play with a finger, and film the whole screen with the finger shown on it;
 *                              play=60x118 numbers=83x75,174x75 are where PLAY and a number in each grid are tapped
 *   gap=60 think=140           milliseconds between presses, and before each piece
 *   then=Escape,ArrowUp,Enter  keys to press once the last piece is down, `beat=700` apart. With touch=1,
 *                              each is a tap at a place on the game's screen, 256 wide or `native`, `drop`,
 *                              `wait`, or a name to type: then=128x120,wait,drop,type:OAK
 *   after=1500                 how long to go on filming at the end
 */
import { writeFileSync } from 'node:fs';

const [url, out, ...rest] = process.argv.slice(2);
const options = Object.fromEntries(rest.map((pair) => pair.split(/=(.*)/s).slice(0, 2)));
const number = (name, fallback) => Number(options[name] ?? fallback);
const seed = number('seed', 7);

const KEYS = {
  Enter: ['Enter', 13],
  Escape: ['Escape', 27],
  Space: [' ', 32],
  ArrowUp: ['ArrowUp', 38],
  ArrowDown: ['ArrowDown', 40],
  ArrowLeft: ['ArrowLeft', 37],
  ArrowRight: ['ArrowRight', 39],
  KeyC: ['c', 67],
  KeyX: ['x', 88],
  KeyZ: ['z', 90],
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function openPage(address) {
  const base = process.env.CHROME_URL;
  const target = await (await fetch(`${base}/json/new?about:blank`, { method: 'PUT' })).json();
  const socket = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve) => (socket.onopen = resolve));
  const waiting = new Map();
  let id = 0;
  socket.onmessage = ({ data }) => {
    const reply = JSON.parse(data);
    const settle = waiting.get(reply.id);
    waiting.delete(reply.id);
    settle?.(reply);
  };
  const send = async (method, params = {}) => {
    id += 1;
    const mine = id;
    socket.send(JSON.stringify({ id: mine, method, params }));
    const reply = await new Promise((resolve) => waiting.set(mine, resolve));
    if (reply.error) {
      throw new Error(`${method}: ${reply.error.message}`);
    }
    return reply.result;
  };
  const run = async (expression) => {
    const { result, exceptionDetails } = await send('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true,
      userGesture: true,
    });
    if (exceptionDetails) {
      throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
    }
    return result.value;
  };
  await send('Page.enable');
  return {
    send,
    run,
    go: async () => {
      await send('Page.navigate', { url: address });
      await sleep(800);
    },
    close: async () => {
      socket.close();
      await fetch(`${base}/json/close/${target.id}`);
    },
  };
}

/** Runs in the page before the game: whatever it plays can be recorded as well as heard. */
const TAP = `{
  const Real = window.AudioContext;
  let one = null;
  window.AudioContext = class {
    constructor() {
      if (!one) {
        one = new Real();
        const out = one.createGain();
        window.filmSound = one.createMediaStreamDestination();
        out.connect(one.destination);
        out.connect(window.filmSound);
        Object.defineProperty(one, 'destination', { value: out });
      }
      return one;
    }
  };
}`;

/**
 * Runs in the page for a film played by touch: a picture of the whole screen,
 * the game where it is on it, and a ring wherever a finger is.
 */
const WHOLE_SCREEN = `{
  const fingers = new Map();
  for (const type of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel']) {
    addEventListener(type, ({ pointerId, clientX, clientY }) => {
      fingers.set(pointerId, { x: clientX, y: clientY, gone: type === 'pointerup' || type === 'pointercancel' ? performance.now() : null });
    }, true);
  }
  window.filmTheScreen = () => {
    const screen = document.createElement('canvas');
    screen.width = innerWidth * devicePixelRatio;
    screen.height = innerHeight * devicePixelRatio;
    const ctx = screen.getContext('2d');
    const draw = () => {
      const game = document.querySelector('canvas');
      const { left, top, width, height } = game.getBoundingClientRect();
      ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = getComputedStyle(document.body).backgroundColor;
      ctx.fillRect(0, 0, innerWidth, innerHeight);
      ctx.drawImage(game, left, top, width, height);
      for (const [id, { x, y, gone }] of fingers) {
        const left = gone === null ? 1 : 1 - (performance.now() - gone) / 160;
        if (left <= 0) { fingers.delete(id); continue; }
        ctx.globalAlpha = left * 0.6;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(x, y, 20, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
      requestAnimationFrame(draw);
    };
    draw();
    return screen;
  };
}`;

const planner = await openPage(options.plan ?? url);
await planner.go();
const forTwo = options.game === '2 PLAYER';
/** Where things are on the game's screen, for reading the well. */
const layout = await planner.run(
  `import('/src/render/layout.ts').then((m) => m.chooseLayout?.(${number('width', 768) * number('dpr', 1)}, ${number('height', 624) * number('dpr', 1)}).layout)`,
);
if (forTwo) {
  await planner.run(
    `import('/tools/film/player.ts').then((m) => { window.duel = new m.Duel(${seed}, ${number('you', 0)}, ${number('blue', 0)}); })`,
  );
}
const turns = forTwo
  ? []
  : await planner.run(
      `import('/tools/film/player.ts').then((m) => m.plan(${seed}, ${number('pieces', 40)}, ${number('high', 15)}, ${JSON.stringify(options.game ?? 'MARATHON')}, ${number('junk', 0)}))`,
    );

const page = await openPage(`${url}?seed=${seed}`);
await page.send('Emulation.setDeviceMetricsOverride', {
  width: number('width', 768),
  height: number('height', 624),
  deviceScaleFactor: number('dpr', 1),
  mobile: 'dpr' in options,
});
if (options.touch) {
  await page.send('Emulation.setTouchEmulationEnabled', { enabled: true });
}
await page.send('Page.addScriptToEvaluateOnNewDocument', {
  source: `${TAP}
    ${options.touch ? WHOLE_SCREEN : ''}
    // Every film is a first visit: no scores or name left from the one before.
    localStorage.clear();
    localStorage.setItem('pallet-blocks:music', ${JSON.stringify(options.music ?? 'A-TYPE')});
    localStorage.setItem('pallet-blocks:game', ${JSON.stringify(options.game ?? 'MARATHON')});
    localStorage.setItem('pallet-blocks:a-type-level', ${JSON.stringify(options.level ?? '0')});
    localStorage.setItem('pallet-blocks:b-type-level', ${JSON.stringify(options.level ?? '0')});
    localStorage.setItem('pallet-blocks:b-type-height', ${JSON.stringify(options.junk ?? '0')});
    localStorage.setItem('pallet-blocks:2-player-you', ${JSON.stringify(options.you ?? '0')});
    localStorage.setItem('pallet-blocks:2-player-blue', ${JSON.stringify(options.blue ?? '0')});
    localStorage.setItem('pallet-blocks:2-player-pace', ${JSON.stringify(options.pace ?? '0')});
    localStorage.setItem('pallet-blocks:start-level', ${JSON.stringify(options.level ?? '1')});`,
});
await page.go();
/** Where on the page a place on the game's own screen is. */
const canvasBox = options.touch
  ? await page.run(`(() => {
      const { left, top, width } = document.querySelector('canvas').getBoundingClientRect();
      return { left, top, scale: width / ${number('native', 256)} };
    })()`)
  : null;
/** How far a finger slides to move a piece one square. */
const slide = options.touch
  ? await planner.run(`import('/src/app/swipes.ts').then((m) => m.slideFor(${canvasBox.scale * 8}))`)
  : 0;
await page.run(`(async () => {
  await new AudioContext().resume();
  const stream = (${options.touch ? 'filmTheScreen()' : "document.querySelector('canvas')"}).captureStream(60);
  stream.addTrack(window.filmSound.stream.getAudioTracks()[0]);
  const parts = [];
  window.film = new MediaRecorder(stream, { mimeType: 'video/webm;codecs=vp8,opus', videoBitsPerSecond: 6e6 });
  window.film.ondataavailable = (event) => parts.push(event.data);
  window.filmed = new Promise((resolve) => (window.film.onstop = () => resolve(new Blob(parts))));
  window.film.start();
})()`);

const touch = (type, x, y, at = Date.now()) =>
  page.send('Input.dispatchTouchEvent', {
    type,
    touchPoints: type === 'touchEnd' ? [] : [{ x, y }],
    timestamp: at / 1000,
  });
/** Draws a finger from one place on the page to another, in `ms` by its own account however slow the browser is to take it. */
const drag = async (x, y, toX, toY, ms) => {
  const steps = Math.max(1, Math.round(ms / 16));
  const from = Date.now();
  await touch('touchStart', x, y, from);
  for (let step = 1; step <= steps; step += 1) {
    await sleep(ms / steps);
    const share = step / steps;
    await touch('touchMove', x + (toX - x) * share, y + (toY - y) * share, from + ms * share);
  }
  await touch('touchEnd', toX, toY, from + ms + 1);
};
const tap = async (x, y) => {
  await touch('touchStart', x, y);
  await sleep(45);
  await touch('touchEnd');
};
const tapGame = (x, y) => tap(canvasBox.left + x * canvasBox.scale, canvasBox.top + y * canvasBox.scale);

/** A piece's keys as a player with one finger would do them: a run of moves is one slide. */
const playByTouch = async (keys) => {
  const wide = number('width', 768);
  const middle = number('height', 624) * 0.6;
  for (let i = 0; i < keys.length; i += 1) {
    const key = keys[i];
    if (key === 'ArrowLeft' || key === 'ArrowRight') {
      let run = 1;
      while (keys[i + run] === key) run += 1;
      i += run - 1;
      const by = (key === 'ArrowLeft' ? -1 : 1) * (run + 0.25) * slide;
      await drag(wide / 2 - by / 2, middle, wide / 2 + by / 2, middle, 60 + run * 30);
    } else if (key === 'KeyX' || key === 'ArrowUp') {
      await tap(wide * 0.8, middle);
    } else if (key === 'KeyZ') {
      await tap(wide * 0.2, middle);
    } else if (key === 'KeyC') {
      await drag(wide / 2, middle, wide / 2, middle - 90, 90);
    } else {
      await drag(wide / 2, middle, wide / 2, middle + 110, 90);
    }
    await sleep(number('gap', 60));
  }
};

const press = async (code) => {
  const letter = code.slice(3);
  const [key, windowsVirtualKeyCode] = KEYS[code] ?? [letter.toLowerCase(), letter.charCodeAt(0)];
  await page.send('Input.dispatchKeyEvent', { type: 'keyDown', code, key, windowsVirtualKeyCode });
  await sleep(25);
  await page.send('Input.dispatchKeyEvent', { type: 'keyUp', code, key, windowsVirtualKeyCode });
};
const grids = { 'A-TYPE': 1, 'B-TYPE': 2, '2 PLAYER': 3 }[options.game] ?? 0;
await sleep(number('title', 1200));
if (options.touch) {
  // PLAY, then the number each grid is already on.
  for (const target of [options.play, ...(options.numbers?.split(',') ?? [])].slice(0, grids + 1)) {
    await tapGame(...target.split('x').map(Number));
    await sleep(number('title', 1200));
  }
} else {
  await press('Enter');
  // The levels come up first, and then the heights.
  for (let left = grids; left > 0; left -= 1) {
    await sleep(number('title', 1200));
    await press('Enter');
  }
}
await sleep(1350);
const play = async (keys) => {
  await sleep(number('think', 140));
  if (options.touch) {
    await playByTouch(keys);
    return;
  }
  for (const code of keys) {
    await press(code);
    await sleep(number('gap', 60) - 25);
  }
};
/** What is in the well: a # for a square with something in it. Null once a round's result is up over it. */
const look = () =>
  page.run(`(() => {
    const { width: across, field, round } = ${JSON.stringify(layout)};
    const canvas = document.querySelector('canvas');
    const scale = canvas.width / across;
    const at = (x, y) => [...canvas.getContext('2d').getImageData(Math.floor((x + 0.5) * scale), Math.floor((y + 0.5) * scale), 1, 1).data];
    if (at(round.x + round.width / 2, round.y + 3).slice(0, 3).join() === '235,234,197') return null;
    return Array.from({ length: 20 }, (_, y) => Array.from({ length: 10 }, (_, x) => {
      const [r, g, b] = at(field.x + x * 8 + 3, field.y + y * 8 + 3);
      return r + g + b > 200 ? '#' : '.';
    }).join(''));
  })()`);
/** Waits for the well to be as the rules say it should. False once the round is over. */
const follow = async () => {
  let seen;
  for (const from = Date.now(); Date.now() - from < 5000; await sleep(30)) {
    seen = await look();
    if (seen === null) return false;
    const up = await planner.run(`duel.follow(${JSON.stringify(seen)})`);
    if (up !== null) {
      cameUp.push(up);
      return true;
    }
  }
  throw new Error(`the well is not as it should be:\n${seen.join('\n')}`);
};
const cameUp = [];
for (let round = 1; forTwo && round <= number('rounds', 1); round += 1) {
  if (round > 1) {
    await planner.run('duel.nextRound()');
    await sleep(number('beat', 700));
    await (options.touch ? tapGame(layout.width / 2, layout.round.y + 100) : press('Enter'));
    await sleep(1350);
  }
  do {
    await play(await planner.run('duel.keys()'));
  } while (await follow());
  // Keys are not listened to at once.
  await sleep(1500);
}
await planner.close();
for (const turn of turns) {
  await play(turn.keys);
  // Moves made while rows go would be lost.
  await sleep(turn.stopMs && turn.stopMs + 20);
}
for (const next of options.then?.split(',') ?? []) {
  await sleep(number('beat', 700));
  if (!options.touch) {
    await press(next);
  } else if (next === 'drop') {
    await playByTouch(['Space']);
  } else if (next.startsWith('type:')) {
    for (const text of next.slice('type:'.length)) {
      await page.send('Input.insertText', { text });
      await sleep(180);
    }
  } else if (next !== 'wait') {
    await tapGame(...next.split('x').map(Number));
  }
}
await sleep(number('after', 1500));

const film = await page.run(`(async () => {
  window.film.stop();
  const bytes = new Uint8Array(await (await window.filmed).arrayBuffer());
  let text = '';
  for (let i = 0; i < bytes.length; i += 8192) text += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(text);
})()`);
writeFileSync(out, Buffer.from(film, 'base64'));
await page.close();
console.log(
  forTwo
    ? `${out}: rows come up, piece by piece ${cameUp.join(' ')}`
    : `${out}: stack ${turns.map((turn) => turn.height).join(' ')}`,
);
