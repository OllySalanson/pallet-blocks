import { BOARD_WIDTH, VISIBLE_ROWS } from '../core/board';
import { fitScale } from '../app/scale';

export interface Rect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export const CELL = 8;
export const BAR_HEIGHT = 16;
const FIELD_WIDTH = BOARD_WIDTH * CELL;
const FIELD_HEIGHT = VISIBLE_ROWS * CELL;

/** Where everything stands on a screen of one size, in the game's own pixels. */
export interface Layout {
  readonly width: number;
  readonly height: number;
  /** Whether there is a bar along the bottom to say what to press. */
  readonly helpBar: boolean;
  /** The well: a cream window with a dark field inset a pixel or two inside its frame. */
  readonly well: Rect;
  readonly field: Rect;
  readonly hold: Rect;
  readonly next: Rect;
  /** How big the squares of the pieces in HOLD and NEXT are, how far apart the pieces, and how far down the first. */
  readonly preview: { readonly cell: number; readonly step: number; readonly top: number };
  /** The windows at the well's sides, or null where the numbers go along the top instead, `numbersY` down. */
  readonly panels: { readonly stats: Rect; readonly callout: Rect; readonly best: Rect } | null;
  readonly numbersY: number;
  /** Beside the well, the marks for how high the other player is. */
  readonly marks: {
    readonly x: number;
    readonly foot: number;
    readonly width: number;
    readonly step: number;
  };
  /** The title's lettering, one word under the other, and the room for its menu and table. */
  readonly title: { readonly y: number; readonly step: number };
  readonly menu: Rect;
  readonly table: Rect;
  /** The two grids: the lettering over them, the top of their windows, and the size of a number's cell. */
  readonly grids: {
    readonly titleY: number;
    readonly y: number;
    readonly height: number;
    readonly gap: number;
  };
  readonly levels: { readonly width: number; readonly cell: number };
  /** The same beside the heights. */
  readonly both: { readonly levels: number; readonly heights: number; readonly cell: number };
  readonly top: Rect;
  /** What is chosen for a game for two: a grid of heights for each, and the speeds. */
  readonly twoPlayer: {
    readonly titleY: number;
    readonly you: Rect;
    readonly blue: Rect;
    /** How wide a height's cell is. */
    readonly cell: number;
    readonly pace: Rect & { readonly columns: number; readonly cell: number };
  };
  /** Where the name is asked for: its height depends on how it is put in. */
  readonly name: {
    readonly x: number;
    readonly width: number;
    readonly y: number;
    readonly fingersY: number;
  };
  readonly results: Rect;
  readonly tally: Rect;
  /** Who has won a round for two. */
  readonly round: Rect;
  /** The ground a rocket stands on. */
  readonly groundY: number;
}

const COLUMN_WIDTH = 74;
const LEFT_X = 5;
const RIGHT_X = 256 - 5 - COLUMN_WIDTH;

/** The handheld's own shape: the well in the middle and a column of windows on either side. */
export const WIDE: Layout = {
  width: 256,
  height: 208,
  helpBar: true,
  well: { x: 85, y: 21, width: 86, height: 166 },
  field: { x: 88, y: 24, width: FIELD_WIDTH, height: FIELD_HEIGHT },
  hold: { x: LEFT_X, y: 21, width: COLUMN_WIDTH, height: 42 },
  next: { x: RIGHT_X, y: 21, width: COLUMN_WIDTH, height: 124 },
  preview: { cell: CELL, step: 21, top: 18 },
  panels: {
    stats: { x: LEFT_X, y: 67, width: COLUMN_WIDTH, height: 58 },
    callout: { x: LEFT_X, y: 129, width: COLUMN_WIDTH, height: 58 },
    best: { x: RIGHT_X, y: 149, width: COLUMN_WIDTH, height: 38 },
  },
  numbersY: 0,
  marks: { x: 81, foot: 24 + FIELD_HEIGHT, width: 3, step: CELL },
  title: { y: 26, step: 30 },
  menu: { x: 17, y: 94, width: 102, height: 92 },
  table: { x: 125, y: 94, width: 110, height: 92 },
  grids: { titleY: 24, y: 46, height: 64, gap: 8 },
  levels: { width: 130, cell: 23 },
  both: { levels: 130, heights: 86, cell: 23 },
  top: { x: 53, y: 118, width: 150, height: 60 },
  twoPlayer: {
    titleY: 34,
    cell: 27,
    you: { x: 26, y: 58, width: 98, height: 64 },
    blue: { x: 132, y: 58, width: 98, height: 64 },
    pace: { x: 26, y: 130, width: 204, height: 47, columns: 5, cell: 40 },
  },
  name: { x: 40, width: 176, y: 54, fingersY: 44 },
  results: { x: 28, y: 22, width: 200, height: 164 },
  tally: { x: 28, y: 22, width: 200, height: 164 },
  round: { x: 48, y: 43, width: 160, height: 122 },
  groundY: 168,
};

/** On a tall screen, HOLD and NEXT are this far over their windows. */
const SIDE_NAME_HEIGHT = 11;

/** The middle and the top of the name over a side window. */
export function sideNameAt(box: Rect): { readonly x: number; readonly y: number } {
  return { x: box.x + (box.width + SHADOW) / 2, y: box.y - SIDE_NAME_HEIGHT };
}

/** The least a tall screen can be. A bar along the bottom needs more. */
export const TALL_LEAST = { width: 134, height: 218 } as const;
const TALL_HELP_HEIGHT = TALL_LEAST.height + BAR_HEIGHT + 1;

/** How tall the title's menu is with so many lines in it. */
function titleMenuHeight(lines: number): number {
  return 14 + lines * 13;
}

/**
 * The title's menu and table with so many lines in the menu. Side by side, the
 * menu is centred on the table; one over the other, the table makes way for it.
 */
export function titleBoxes(layout: Layout, lines: number): { readonly menu: Rect; readonly table: Rect } {
  const { menu, table } = layout;
  const height = titleMenuHeight(lines);
  if (layout.panels) {
    return { menu: { ...menu, y: menu.y + Math.floor((menu.height - height) / 2), height }, table };
  }
  const down = height - menu.height;
  return { menu: { ...menu, height }, table: { ...table, y: table.y + down, height: table.height - down } };
}

/** A window's shadow shows this far past its right side and its foot. */
const SHADOW = 2;

/** From the top of the numbers to the bottom of the well's shadow. */
const TALL_PLAY_HEIGHT = 196;
const TALL_MENU_WIDTH = 102;
/** From the top of the title's lettering to its menu. */
const LETTERING_HEIGHT = 54;
/** The most lines the title's menu has are PLAY, GAME, LEVEL, MUSIC and SOUND. */
const TITLE_MENU_HEIGHT = titleMenuHeight(5);

const centred = (space: number, size: number) => Math.floor((space - size) / 2);
const clamp = (value: number, least: number, most: number) => Math.min(Math.max(value, least), most);

/**
 * A phone held upright, laid out as the official phone game is: the lines, the
 * score and the level along the top with the best score under it, and the well
 * as wide as it can be, with HOLD at its top left and NEXT at its top right.
 */
export function tallLayout(width: number, height: number): Layout {
  const helpBar = height >= TALL_HELP_HEIGHT;
  const top = BAR_HEIGHT + 1;
  const bottom = helpBar ? height - BAR_HEIGHT - 1 : height;
  const room = bottom - top;

  const playY = top + centred(room, TALL_PLAY_HEIGHT);
  const well = {
    x: centred(width, FIELD_WIDTH + 4),
    y: playY + 30,
    width: FIELD_WIDTH + 4,
    height: FIELD_HEIGHT + 4,
  };
  const right = well.x + well.width;
  // Each side window stands in the middle of what is left beside the well, shadows included.
  const side = Math.min(30, width - right - SHADOW * 2);
  const holdX = centred(well.x, side + SHADOW);
  const nextX = right + SHADOW + centred(width - right - SHADOW, side + SHADOW);
  const cell = side >= 26 ? 5 : 4;
  const step = cell * 2 + 8;
  // Their names stand over them, level with the top of the well.
  const sideY = well.y + SIDE_NAME_HEIGHT;

  // The table on the title takes what the menu leaves it, up to as many rows as the wide one has.
  const spare = room - (3 + LETTERING_HEIGHT + TITLE_MENU_HEIGHT + 5 + 92 + 4);
  const air = clamp(Math.floor(spare / 4), 0, 16);
  const titleY = top + 3 + air;
  const menu = {
    x: centred(width, TALL_MENU_WIDTH),
    y: titleY + LETTERING_HEIGHT + air,
    width: TALL_MENU_WIDTH,
    height: TITLE_MENU_HEIGHT,
  };
  const tableY = menu.y + menu.height + 5 + air;
  const table = {
    x: centred(width, Math.min(130, width - 6)),
    y: tableY,
    width: Math.min(130, width - 6),
    height: Math.min(92, bottom - 4 - tableY),
  };

  const gridsRoom = clamp(centred(room, 150), 0, 40);
  const gridTitleY = top + 6 + Math.floor(gridsRoom / 2);
  const gridsY = gridTitleY + 24;
  const windowWidth = Math.min(150, width - 6);

  const resultsWidth = Math.min(200, width - 6);
  const pairWidth = 62;
  const pairX = centred(width, pairWidth * 2 + 5 + SHADOW);
  const twoY = gridTitleY + 24;
  const over = (tall: number) => ({
    x: centred(width, resultsWidth),
    y: top + centred(room, tall),
    width: resultsWidth,
    height: tall,
  });

  return {
    width,
    height,
    helpBar,
    well,
    field: { x: well.x + 2, y: well.y + 2, width: FIELD_WIDTH, height: FIELD_HEIGHT },
    hold: { x: holdX, y: sideY, width: side, height: 8 + step },
    next: { x: nextX, y: sideY, width: side, height: 8 + step * 5 },
    preview: { cell, step, top: 4 },
    panels: null,
    numbersY: playY + 3,
    // Under HOLD, down to the foot of the well.
    marks: { x: holdX + centred(side, 8), foot: well.y + 2 + FIELD_HEIGHT, width: 8, step: 6 },
    title: { y: titleY, step: 28 },
    menu,
    table,
    grids: { titleY: gridTitleY, y: gridsY, height: 62, gap: 4 },
    levels: { width: 124, cell: 23 },
    both: { levels: 77, heights: 49, cell: 15 },
    top: {
      x: centred(width, windowWidth),
      y: gridsY + 62 + 8 + Math.floor(gridsRoom / 4),
      width: windowWidth,
      height: 60,
    },
    twoPlayer: {
      titleY: gridTitleY,
      cell: 20,
      you: { x: pairX, y: twoY, width: pairWidth, height: 62 },
      blue: { x: pairX + pairWidth + 5, y: twoY, width: pairWidth, height: 62 },
      pace: { x: pairX, y: twoY + 62 + 7, width: pairWidth * 2 + 5, height: 62, columns: 3, cell: 41 },
    },
    // A phone's keyboard comes up over the bottom half.
    name: { x: centred(width, windowWidth), width: windowWidth, y: top + 30, fingersY: top + 6 },
    results: over(164),
    tally: over(172),
    round: over(122),
    groundY: bottom - 24,
  };
}

/**
 * The layout for a space of so many device pixels, and how many of them each
 * game pixel gets: whichever is drawn bigger. A tall one is cut to the space,
 * so it fills a phone from edge to edge.
 */
export function chooseLayout(
  availableWidth: number,
  availableHeight: number,
): { readonly layout: Layout; readonly scale: number } {
  const wide = fitScale(availableWidth, availableHeight, WIDE.width, WIDE.height);
  const tall = Math.floor(Math.min(availableWidth / TALL_LEAST.width, availableHeight / TALL_LEAST.height));
  // A host that has not said how tall it is gets the handheld, which has a shape of its own.
  if (!Number.isFinite(availableHeight) || tall <= wide) {
    return { layout: WIDE, scale: wide };
  }
  return {
    layout: tallLayout(Math.floor(availableWidth / tall), Math.floor(availableHeight / tall)),
    scale: tall,
  };
}
