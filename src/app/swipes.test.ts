import { describe, expect, it } from 'vitest';
import { FLICK_MS, slideFor, Swipes, TAP_MS, type Gesture } from './swipes';

const STEP = 24;

/** Draws a finger through `points` ([x, y, ms]) with a picture every 16 ms, and says what it asked for. */
function finger(...points: [number, number, number][]): string[] {
  const said: string[] = [];
  const say = (gesture: Gesture) => {
    said.push(
      gesture.type === 'step'
        ? gesture.by < 0
          ? 'left'
          : 'right'
        : gesture.type === 'faster'
          ? gesture.on
            ? 'faster'
            : 'slower'
          : gesture.type === 'tap'
            ? `tap ${gesture.x}`
            : gesture.type,
    );
  };
  const swipes = new Swipes(STEP, say);
  const [first, ...rest] = points;
  swipes.start(...first!);
  let from = first!;
  for (const to of rest) {
    for (let at = from[2] + 16; at < to[2]; at += 16) {
      const share = (at - from[2]) / (to[2] - from[2]);
      swipes.move(from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share, at);
    }
    swipes.move(...to);
    from = to;
  }
  swipes.end(...from);
  return said;
}

const times = (count: number, word: string) => Array.from({ length: count }, () => word);

describe('a finger on the screen', () => {
  it('keeps to the squares it slides over, unless they are too small to aim at', () => {
    expect(slideFor(30)).toBe(30);
    expect(slideFor(10)).toBe(22);
  });

  it('takes the piece with it as it slides, a square at a time, and back', () => {
    expect(finger([100, 100, 0], [100 + STEP * 3 + 5, 100, 300])).toEqual(times(3, 'right'));
    expect(finger([200, 100, 0], [200 - STEP * 2 - 5, 100, 200])).toEqual(times(2, 'left'));
    expect(finger([100, 100, 0], [100 + STEP * 2, 100, 200], [100, 100, 400])).toEqual([
      ...times(2, 'right'),
      ...times(2, 'left'),
    ]);
  });

  it('slides in a line that is not quite level without dropping or holding', () => {
    expect(finger([100, 100, 0], [100 + STEP * 5, 140, 250])).toEqual(times(5, 'right'));
    expect(finger([300, 140, 0], [300 - STEP * 5, 100, 250])).toEqual(times(5, 'left'));
  });

  it('taps where it was put down, if it hardly moves and is soon lifted', () => {
    expect(finger([60, 300, 0], [64, 304, 90])).toEqual(['tap 60']);
    expect(finger([60, 300, 0], [60, 300, TAP_MS + 50])).toEqual([]);
    expect(finger([60, 300, 0], [78, 300, 90])).toEqual([]);
  });

  it('drops with a flick down, once, when it is lifted', () => {
    expect(finger([100, 100, 0], [104, 180, 120])).toEqual(['drop']);
    expect(finger([100, 100, 0], [100, 115, 60])).toEqual([]);
  });

  it('brings the piece down faster while it slides down slowly, and does not drop it', () => {
    expect(finger([100, 100, 0], [100, 260, 900])).toEqual(['faster', 'slower']);
    // Going back up lets go.
    expect(finger([100, 100, 0], [100, 260, 900], [100, 200, 1500])).toEqual(['faster', 'slower']);
  });

  it('keeps bringing it down while the finger rests, though it wavers', () => {
    expect(finger([100, 100, 0], [100, 200, 600], [118, 204, 1500])).toEqual(['faster', 'slower']);
  });

  it('holds with a swipe up, as soon as it is one, and once', () => {
    const said: string[] = [];
    const swipes = new Swipes(STEP, ({ type }) => said.push(type));
    swipes.start(100, 300, 0);
    swipes.move(100, 280, 30);
    expect(said).toEqual([]);
    swipes.move(101, 260, 60);
    expect(said).toEqual(['hold']);
    swipes.move(180, 200, 120);
    swipes.end(180, 200, 130);
    expect(said).toEqual(['hold']);
  });

  it('does not hold for a finger creeping up', () => {
    expect(finger([100, 300, 0], [100, 240, FLICK_MS * 3])).toEqual([]);
  });

  it('slides and then flicks down without being lifted', () => {
    expect(finger([100, 100, 0], [100 + STEP * 2 + 2, 104, 200], [152, 190, 320])).toEqual([
      'right',
      'right',
      'drop',
    ]);
  });

  it('lets go of everything when it is taken away', () => {
    const said: string[] = [];
    const swipes = new Swipes(STEP, (gesture) =>
      said.push(gesture.type === 'faster' ? String(gesture.on) : gesture.type),
    );
    swipes.start(100, 100, 0);
    swipes.move(100, 120, 200);
    swipes.move(100, 180, 500);
    swipes.cancel();
    swipes.end(100, 300, 510);
    expect(said).toEqual(['true', 'false']);
  });
});
