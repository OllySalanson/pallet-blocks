import { describe, expect, it } from 'vitest';
import { SoundSetting, type HostSound } from './soundSetting';

function setUp(host: HostSound = {}, saved = false) {
  const speaker = { muted: false };
  const writes: boolean[] = [];
  const sound = new SoundSetting(speaker, host, { read: () => saved, write: (on) => writes.push(on) });
  return { sound, speaker, writes };
}

describe('the sound setting on the game’s own page', () => {
  it('opens as this browser left it', () => {
    expect(setUp({}, false).speaker.muted).toBe(false);
    expect(setUp({}, true).speaker.muted).toBe(true);
  });

  it('is kept each time the player changes it', () => {
    const { sound, speaker, writes } = setUp();
    sound.toggle();
    expect(speaker.muted).toBe(true);
    sound.toggle();
    expect(speaker.muted).toBe(false);
    expect(writes).toEqual([true, false]);
  });
});

describe('the sound setting under a host with one of its own', () => {
  it('opens as the host is set, whatever this browser left', () => {
    expect(setUp({ muted: true }, false).speaker.muted).toBe(true);
    expect(setUp({ muted: false }, true).speaker.muted).toBe(false);
  });

  it('tells the host of every change the player makes, and leaves the keeping of it to the host', () => {
    const heard: boolean[] = [];
    const { sound, writes } = setUp({ muted: false, onMutedChange: (muted) => heard.push(muted) });
    sound.toggle();
    sound.toggle();
    expect(heard).toEqual([true, false]);
    expect(writes).toEqual([]);
  });

  it('follows the host without telling it what it already knows', () => {
    const heard: boolean[] = [];
    const { sound, speaker } = setUp({ muted: false, onMutedChange: (muted) => heard.push(muted) });
    sound.set(true);
    expect(speaker.muted).toBe(true);
    sound.set(true);
    sound.set(false);
    expect(speaker.muted).toBe(false);
    expect(heard).toEqual([]);
  });
});
