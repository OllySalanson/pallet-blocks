import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { audible, FakeContext } from './fakeAudio';
import { LOOKAHEAD_S, LOUDEST, Music } from './music';
import { Speaker } from './speaker';
import type { Tune } from './tunes';

/** Four notes going up, a tenth of a second each, so what is heard says where the tune is. */
const voice = { wave: 'pulse50', volume: 0.5, sustain: 0.5, decay: 0.1, gate: 1 } as const;
const TUNE: Tune = {
  barSteps: 4,
  stepMs: 100,
  dangerRate: 2,
  instruments: { lead: voice, harmony: voice, bass: voice },
  voices: { lead: 'a4 b4 c5 d5', harmony: '-:4', bass: '-:4', drums: '-:4' },
};
const LETTERS: Readonly<Record<number, string>> = { 440: 'a', 494: 'b', 523: 'c', 587: 'd' };

describe('music', () => {
  let speaker: Speaker;
  let ctx: FakeContext;

  beforeEach(() => {
    vi.stubGlobal('window', { AudioContext: FakeContext });
    speaker = new Speaker();
    speaker.unlock();
    ctx = FakeContext.last!;
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  /** Lets `ms` go by at `fps`, and returns the notes that were heard in it, in order. */
  function listen(music: Music, ms: number, fps = 60): string {
    const from = ctx.currentTime;
    const until = from + ms / 1000;
    const heard = new Set<(typeof ctx.sources)[number]>();
    const note = () => {
      for (const source of audible(ctx)) {
        if (source.startedAt! >= from && source.startedAt! <= ctx.currentTime) {
          heard.add(source);
        }
      }
    };
    while (ctx.currentTime < until - 1e-9) {
      music.update();
      ctx.currentTime = Math.min(until, ctx.currentTime + 1 / fps);
      note();
    }
    return [...heard]
      .sort((a, b) => a.startedAt! - b.startedAt!)
      .map((source) => LETTERS[Math.round(source.hz!)])
      .join('');
  }

  it('plays a tune round and round', () => {
    const music = new Music(speaker);
    music.play(TUNE);
    expect(listen(music, 1000)).toBe('abcdabcdab');
  });

  it('plays a tune once through when that is what is asked, and the next one round and round again', () => {
    const music = new Music(speaker);
    music.play(TUNE, true);
    expect(listen(music, 1000)).toBe('abcd');
    music.play(TUNE);
    expect(listen(music, 600)).toBe('abcdab');
  });

  it('keeps time however few frames a second the page draws', () => {
    const music = new Music(speaker);
    music.play(TUNE);
    expect(listen(music, 1000, 6)).toBe('abcdabcdab');
    const times = audible(ctx).map((source) => source.startedAt!);
    times.slice(1).forEach((at, i) => expect(at - times[i]!).toBeCloseTo(0.1));
  });

  it('takes up where it was after a stall, without a rush of late notes', () => {
    const music = new Music(speaker);
    music.play(TUNE);
    listen(music, 200);
    ctx.currentTime += 5;
    const late = audible(ctx).length;
    music.update();
    expect(audible(ctx).length - late).toBeLessThanOrEqual(Math.ceil(LOOKAHEAD_S / 0.1));
  });

  it('starts again, faster, when the stack is high, and at its own speed when it is not', () => {
    const music = new Music(speaker);
    music.play(TUNE);
    expect(listen(music, 250)).toBe('abc');
    music.setDanger(true);
    expect(listen(music, 400)).toBe('abcdabcd');
    // Still high: it carries on rather than starting again at every piece.
    music.setDanger(true);
    expect(listen(music, 200)).toBe('abcd');
    music.setDanger(false);
    expect(listen(music, 250)).toBe('abc');
  });

  it('is silent while paused and carries on from the next note', () => {
    const music = new Music(speaker);
    music.play(TUNE);
    expect(listen(music, 250)).toBe('abc');
    music.pause();
    expect(audible(ctx)).toEqual([]);
    expect(listen(music, 3000)).toBe('');
    music.resume();
    expect(listen(music, 250)).toBe('dab');
  });

  it('stops at once, and starts the next tune from its beginning at its own speed', () => {
    const music = new Music(speaker);
    music.play(TUNE);
    music.setDanger(true);
    listen(music, 130);
    music.stop();
    expect(music.playing).toBeNull();
    expect(audible(ctx)).toEqual([]);
    expect(listen(music, 500)).toBe('');
    music.play(TUNE);
    expect(listen(music, 250)).toBe('abc');
  });

  it('goes quiet with the sound setting, and comes back in where the tune has got to', () => {
    const music = new Music(speaker);
    music.play(TUNE);
    expect(listen(music, 210)).toBe('ab');
    speaker.muted = true;
    expect(audible(ctx)).toEqual([]);
    expect(listen(music, 400)).toBe('');
    speaker.muted = false;
    // Six notes in, it is at c again.
    expect(listen(music, 400)).toBe('cdab');
  });

  it('plays nothing for a host whose music is off', () => {
    const music = new Music(speaker, 0);
    music.play(TUNE);
    expect(listen(music, 500)).toBe('');
  });

  it('is as loud as the host sets it, up to three times its own level', () => {
    const levelAt = (volume: number) => {
      const music = new Music(speaker, volume);
      music.play(TUNE);
      const before = audible(ctx).length;
      music.update();
      const [bus] = [...audible(ctx)[before]!.outputs].flatMap((node) => [...node.outputs]);
      return bus!.gain.value;
    };
    expect(levelAt(1)).toBe(1);
    expect(levelAt(0.35)).toBe(0.35);
    expect(levelAt(2.2)).toBe(2.2);
    expect(levelAt(50)).toBe(LOUDEST);
  });

  it('waits for the first key press, and starts from the beginning', () => {
    const locked = new Speaker();
    const music = new Music(locked);
    music.play(TUNE);
    music.update();
    locked.unlock();
    ctx = FakeContext.last!;
    expect(listen(music, 250)).toBe('abc');
  });
});
