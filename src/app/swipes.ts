/** What a finger on the screen asks for. */
export type Gesture =
  /** The finger has slid one more square across. */
  | { readonly type: 'step'; readonly by: -1 | 1 }
  | { readonly type: 'tap'; readonly x: number; readonly y: number }
  /** Flicked down. */
  | { readonly type: 'drop' }
  /** Sliding down, or no longer. */
  | { readonly type: 'faster'; readonly on: boolean }
  /** Swiped up. */
  | { readonly type: 'hold' };

/** A finger that has gone no further than this has not moved. */
export const TAP_SLOP_PX = 12;
/** A finger resting longer than this was not tapping. */
export const TAP_MS = 350;
/** A flick goes at least this far, up or down, and no longer than this. */
export const FLICK_PX = 32;
export const FLICK_MS = 260;
/** A finger slides at least this far for each square, however small the well is. */
const LEAST_SLIDE_PX = 22;

/** How far a finger slides for each square, when a square on the screen is `squarePx` wide. */
export function slideFor(squarePx: number): number {
  return Math.max(LEAST_SLIDE_PX, squarePx);
}

/**
 * Reads one finger the way the official games on phones do: slide it across and
 * the piece goes with it, a square at a time; tap to turn; flick down to drop;
 * slide down to bring the piece down faster; swipe up to hold.
 *
 * Places are in the page's own pixels and times in milliseconds. A flick or a
 * swipe up may follow a slide without the finger being lifted.
 */
export class Swipes {
  private readonly emit: (gesture: Gesture) => void;
  /** How far the finger slides for each square the piece moves. */
  stepPx: number;

  private down: { readonly x: number; readonly y: number; readonly at: number } | null = null;
  private moved = false;
  private held = false;
  private faster = false;
  /** Where the next square across is counted from. */
  private fromX = 0;
  /** Where, and when, the finger last began to go up or down. */
  private fromY = 0;
  private turnedAt = 0;
  private lastY = 0;
  private heading: -1 | 0 | 1 = 0;

  constructor(stepPx: number, emit: (gesture: Gesture) => void) {
    this.stepPx = stepPx;
    this.emit = emit;
  }

  start(x: number, y: number, at: number): void {
    this.cancel();
    this.down = { x, y, at };
    this.moved = false;
    this.held = false;
    this.fromX = x;
    this.startUpOrDown(y, at);
    this.lastY = y;
  }

  move(x: number, y: number, at: number): void {
    const down = this.down;
    if (!down || this.held) {
      return;
    }
    if (Math.hypot(x - down.x, y - down.y) > TAP_SLOP_PX) {
      this.moved = true;
    }
    this.acrossTo(x, y, at);
    this.upOrDownTo(x, y, at);
    this.lastY = y;
  }

  end(x: number, y: number, at: number): void {
    const down = this.down;
    if (!down) {
      return;
    }
    this.move(x, y, at);
    const flicked = !this.held && this.isFlick(x, y, at) && y > this.fromY;
    const tapped = !this.moved && at - down.at <= TAP_MS;
    this.cancel();
    if (flicked) {
      this.emit({ type: 'drop' });
    } else if (tapped) {
      this.emit({ type: 'tap', x: down.x, y: down.y });
    }
  }

  /** The finger is gone, and means nothing by it. */
  cancel(): void {
    this.down = null;
    this.setFaster(false);
  }

  private acrossTo(x: number, y: number, at: number): void {
    // A finger going straight down wavers, and the piece must not.
    const slack = this.faster ? this.stepPx : 0;
    while (Math.abs(x - this.fromX) >= this.stepPx + slack) {
      const by = x > this.fromX ? 1 : -1;
      this.fromX += by * (this.stepPx + slack);
      this.setFaster(false);
      this.startUpOrDown(y, at);
      this.emit({ type: 'step', by });
      if (slack > 0) {
        break;
      }
    }
  }

  private upOrDownTo(x: number, y: number, at: number): void {
    const heading = Math.sign(y - this.lastY) as -1 | 0 | 1;
    if (heading !== 0 && heading !== this.heading) {
      this.startUpOrDown(this.lastY, at);
      this.heading = heading;
      if (heading < 0) {
        this.setFaster(false);
      }
    }
    if (this.isFlick(x, y, at) && y < this.fromY) {
      this.held = true;
      this.setFaster(false);
      this.emit({ type: 'hold' });
    } else if (y - this.fromY >= FLICK_PX && at - this.turnedAt > FLICK_MS && this.isUpright(x, y)) {
      // Too slow to be a flick.
      this.setFaster(true);
    }
  }

  private startUpOrDown(y: number, at: number): void {
    this.fromY = y;
    this.turnedAt = at;
    this.heading = 0;
  }

  /** Whether the finger is going quickly and mostly up or down. */
  private isFlick(x: number, y: number, at: number): boolean {
    return Math.abs(y - this.fromY) >= FLICK_PX && at - this.turnedAt <= FLICK_MS && this.isUpright(x, y);
  }

  private isUpright(x: number, y: number): boolean {
    return Math.abs(y - this.fromY) > Math.abs(x - this.fromX) * 1.5;
  }

  private setFaster(on: boolean): void {
    if (on !== this.faster) {
      this.faster = on;
      this.emit({ type: 'faster', on });
    }
  }
}
