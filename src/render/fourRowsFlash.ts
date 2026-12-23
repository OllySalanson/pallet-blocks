/** A picture of the 1989 games', in milliseconds. */
const PICTURE_MS = 1000 / 60;
/**
 * The pictures of four rows going that are white all over behind the pieces,
 * counted from the one the rows went on. The 1989 living-room game turned one
 * picture in every four white, five times in a third of a second. These are its
 * first and third and no more: three flashes in a second can set off a seizure.
 */
export const WHITE_PICTURES: readonly number[] = [0, 8];

/** Says which drawn pictures are white while four rows go. */
export class FourRowsFlash {
  /** How many of this clear's flashes have been drawn. */
  private drawn = 0;

  /**
   * Whether the picture about to be drawn is white, `elapsedMs` into `rows`
   * rows going (0 rows while none are). A flash whose moment fell between two
   * pictures is drawn on the later one, so a slow machine misses none.
   */
  isWhite(rows: number, elapsedMs: number): boolean {
    if (rows !== 4) {
      this.drawn = 0;
      return false;
    }
    const picture = Math.round(elapsedMs / PICTURE_MS);
    const due = WHITE_PICTURES.filter((white) => white <= picture).length;
    const owed = due > this.drawn;
    this.drawn = due;
    return owed || WHITE_PICTURES.includes(picture);
  }
}
