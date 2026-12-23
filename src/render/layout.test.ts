import { describe, expect, it } from 'vitest';
import {
  BAR_HEIGHT,
  chooseLayout,
  tallLayout,
  TALL_LEAST,
  sideNameAt,
  titleBoxes,
  WIDE,
  type Layout,
  type Rect,
} from './layout';

/** Phones held upright, as a page sees them under the browser's own bars: width, height, device pixels to each. */
const PHONES = {
  'small Android': [360, 640, 2],
  'Android under its bars': [360, 560, 3],
  Pixel: [412, 732, 2.625],
  'iPhone SE': [375, 553, 2],
  iPhone: [390, 664, 3],
  'big iPhone': [430, 739, 3],
} as const;

const overlaps = (a: Rect, b: Rect) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

/** A window with the two pixels of shadow at its right and foot. */
const shadowed = (box: Rect) => ({ ...box, width: box.width + 2, height: box.height + 2 });

function expectToFit(layout: Layout, boxes: readonly Rect[]): void {
  const bottom = layout.helpBar ? layout.height - BAR_HEIGHT - 1 : layout.height;
  for (const box of boxes.map(shadowed)) {
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(layout.width);
    expect(box.y).toBeGreaterThan(BAR_HEIGHT);
    expect(box.y + box.height).toBeLessThanOrEqual(bottom);
  }
  boxes.forEach((a, i) =>
    boxes.slice(i + 1).forEach((b) => expect(overlaps(shadowed(a), b), JSON.stringify([a, b])).toBe(false)),
  );
}

describe('the layout', () => {
  it('is the handheld on a screen that is wider than it is tall, or hardly taller', () => {
    expect(chooseLayout(1280, 720)).toEqual({ layout: WIDE, scale: 3 });
    expect(chooseLayout(768, 624)).toEqual({ layout: WIDE, scale: 3 });
    expect(chooseLayout(640, 360).layout).toBe(WIDE);
    expect(chooseLayout(600, 600).layout).toBe(WIDE);
    expect(chooseLayout(1000, Infinity).layout).toBe(WIDE);
  });

  it('shrinks the handheld when there is no room for either', () => {
    expect(chooseLayout(128, 104)).toEqual({ layout: WIDE, scale: 0.5 });
  });

  it.each(Object.entries(PHONES))(
    'makes the well more than half as wide as the screen: %s',
    (_, [w, h, dpr]) => {
      const { layout, scale } = chooseLayout(w * dpr, h * dpr);
      expect(Number.isInteger(scale)).toBe(true);
      const share = (layout.field.width * scale) / (w * dpr);
      expect(share).toBeGreaterThan(0.5);
      expect(share).toBeLessThan(0.65);
      // And it fills the phone, but for less than one game pixel.
      expect(w * dpr - layout.width * scale).toBeLessThan(scale);
      expect(h * dpr - layout.height * scale).toBeLessThan(scale);
    },
  );

  const sizes = [
    TALL_LEAST,
    ...Object.values(PHONES).map(([w, h, dpr]) => chooseLayout(w * dpr, h * dpr).layout),
    { width: 180, height: 320 },
  ].map(({ width, height }) => [width, height] as const);

  it.each(sizes)(
    'has everything on a screen of %i by %i, and nothing on top of anything',
    (width, height) => {
      const tall = tallLayout(width, height);
      expectToFit(tall, [tall.well, tall.hold, tall.next]);
      // HOLD and NEXT are 22 pixels of letters each, over windows that may be narrower.
      const names = [tall.hold, tall.next].map((box) => ({ x: Math.floor(sideNameAt(box).x - 11) }));
      expect(names[0]!.x).toBeGreaterThanOrEqual(1);
      expect(names[0]!.x + 22).toBeLessThan(tall.well.x);
      expect(names[1]!.x).toBeGreaterThan(tall.well.x + tall.well.width);
      expect(names[1]!.x + 22).toBeLessThan(width);
      // Four lines, MARATHON's LEVEL, and a host's EXIT. There is room for the three best scores, or two over EXIT.
      for (const [lines, scores] of [
        [4, 3],
        [5, 3],
        [6, 2],
      ] as const) {
        const { menu, table } = titleBoxes(tall, lines);
        expectToFit(tall, [menu, table]);
        expect(menu.height).toBe(14 + lines * 13);
        expect(table.height).toBeGreaterThanOrEqual(19 + scores * 12);
      }
      expectToFit(tall, [{ ...tall.top, y: tall.grids.y, height: tall.grids.height }, tall.top]);
      expect(tall.both.levels + tall.grids.gap + tall.both.heights).toBeLessThanOrEqual(width - 4);
      expect(tall.levels.width).toBeLessThanOrEqual(width - 4);
      expectToFit(tall, [tall.results]);
      expectToFit(tall, [tall.tally]);
      const { you, blue, pace } = tall.twoPlayer;
      expectToFit(tall, [you, blue, pace]);
      expectToFit(tall, [tall.round]);
      // BLUE's marks, twenty high, are under HOLD and clear of the well.
      const { marks } = tall;
      const column = {
        x: marks.x,
        y: marks.foot - 20 * marks.step,
        width: marks.width,
        height: 20 * marks.step,
      };
      expectToFit(tall, [tall.hold, column, tall.well]);
      // The row that peeks out above the well is clear of the numbers over it.
      expect(tall.field.y - 8).toBeGreaterThanOrEqual(tall.numbersY + 20);
    },
  );

  it('keeps the handheld as it was', () => {
    expectToFit(WIDE, [WIDE.twoPlayer.you, WIDE.twoPlayer.blue, WIDE.twoPlayer.pace]);
    expectToFit(WIDE, [WIDE.round]);
    // BLUE's marks go up beside the well, a row of it to each.
    const { marks, hold, well, field } = WIDE;
    expect(marks.x).toBeGreaterThanOrEqual(hold.x + hold.width + 2);
    expect(marks.x + marks.width).toBeLessThan(well.x);
    expect([marks.step, marks.foot]).toEqual([8, field.y + field.height]);
    expectToFit(WIDE, [WIDE.well, WIDE.hold, WIDE.next, ...Object.values(WIDE.panels!)]);
    expect(WIDE.field).toEqual({ x: 88, y: 24, width: 80, height: 160 });
  });
});
