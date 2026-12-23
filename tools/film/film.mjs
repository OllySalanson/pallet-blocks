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
 *   width=768 height=624       the size of the page; dpr=2 for a phone's screen
 *   plan=http://...            the server to plan on, when filming an older copy
 *   gap=60 think=140           milliseconds between presses, and before each piece
 *   then=Escape,ArrowUp,Enter  keys to press once the last piece is down, `beat=700` apart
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

const planner = await openPage(options.plan ?? url);
await planner.go();
const turns = await planner.run(
  `import('/tools/film/player.ts').then((m) => m.plan(${seed}, ${number('pieces', 40)}, ${number('high', 15)}, ${JSON.stringify(options.game ?? 'MARATHON')}, ${number('junk', 0)}))`,
);
await planner.close();

const page = await openPage(`${url}?seed=${seed}`);
await page.send('Emulation.setDeviceMetricsOverride', {
  width: number('width', 768),
  height: number('height', 624),
  deviceScaleFactor: number('dpr', 1),
  mobile: 'dpr' in options,
});
await page.send('Page.addScriptToEvaluateOnNewDocument', {
  source: `${TAP}
    // Every film is a first visit: no scores or name left from the one before.
    localStorage.clear();
    localStorage.setItem('pallet-blocks:music', ${JSON.stringify(options.music ?? 'A-TYPE')});
    localStorage.setItem('pallet-blocks:game', ${JSON.stringify(options.game ?? 'MARATHON')});
    localStorage.setItem('pallet-blocks:a-type-level', ${JSON.stringify(options.level ?? '0')});
    localStorage.setItem('pallet-blocks:b-type-level', ${JSON.stringify(options.level ?? '0')});
    localStorage.setItem('pallet-blocks:b-type-height', ${JSON.stringify(options.junk ?? '0')});
    localStorage.setItem('pallet-blocks:start-level', ${JSON.stringify(options.level ?? '1')});`,
});
await page.go();
await page.run(`(async () => {
  await new AudioContext().resume();
  const stream = document.querySelector('canvas').captureStream(60);
  stream.addTrack(window.filmSound.stream.getAudioTracks()[0]);
  const parts = [];
  window.film = new MediaRecorder(stream, { mimeType: 'video/webm;codecs=vp8,opus', videoBitsPerSecond: 6e6 });
  window.film.ondataavailable = (event) => parts.push(event.data);
  window.filmed = new Promise((resolve) => (window.film.onstop = () => resolve(new Blob(parts))));
  window.film.start();
})()`);

const press = async (code) => {
  const letter = code.slice(3);
  const [key, windowsVirtualKeyCode] = KEYS[code] ?? [letter.toLowerCase(), letter.charCodeAt(0)];
  await page.send('Input.dispatchKeyEvent', { type: 'keyDown', code, key, windowsVirtualKeyCode });
  await sleep(25);
  await page.send('Input.dispatchKeyEvent', { type: 'keyUp', code, key, windowsVirtualKeyCode });
};
await sleep(number('title', 1200));
await press('Enter');
// The levels come up first, and then the heights.
for (let grids = { 'A-TYPE': 1, 'B-TYPE': 2 }[options.game] ?? 0; grids > 0; grids -= 1) {
  await sleep(number('title', 1200));
  await press('Enter');
}
await sleep(1350);
for (const turn of turns) {
  await sleep(number('think', 140));
  for (const code of turn.keys) {
    await press(code);
    await sleep(number('gap', 60) - 25);
  }
  // Moves made while rows go would be lost.
  await sleep(turn.stopMs && turn.stopMs + 20);
}
for (const code of options.then?.split(',') ?? []) {
  await sleep(number('beat', 700));
  await press(code);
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
console.log(`${out}: stack ${turns.map((turn) => turn.height).join(' ')}`);
