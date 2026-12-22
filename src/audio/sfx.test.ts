import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { audible, FakeContext } from './fakeAudio';
import { Sfx } from './sfx';
import { Speaker } from './speaker';

describe('sound', () => {
  beforeEach(() => {
    vi.stubGlobal('window', { AudioContext: FakeContext });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('muting cuts a jingle that is still playing', () => {
    const speaker = new Speaker();
    const sfx = new Sfx(speaker);
    speaker.unlock();
    const ctx = FakeContext.last!;
    sfx.play('gameOver');
    sfx.play('hardDrop');
    expect(audible(ctx).length).toBeGreaterThan(0);

    speaker.muted = true;
    expect(audible(ctx)).toEqual([]);
    sfx.play('lock');
    expect(audible(ctx)).toEqual([]);
  });

  it('plays again once sound is back on, without bringing back what was cut', () => {
    const speaker = new Speaker();
    const sfx = new Sfx(speaker);
    speaker.unlock();
    const ctx = FakeContext.last!;
    sfx.play('levelUp', 0.32);
    const cut = [...ctx.sources];
    speaker.muted = true;
    speaker.muted = false;
    sfx.play('menuSelect');
    const heard = audible(ctx);
    expect(heard.length).toBeGreaterThan(0);
    expect(heard.some((source) => cut.includes(source))).toBe(false);
  });
});
