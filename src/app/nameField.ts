import { NAME_MAX_LENGTH } from './highScores';

/**
 * A text box nobody sees, laid over the name on the picture, so that tapping
 * it brings up the phone's own keyboard. What is typed goes to `onType`.
 */
export class NameField {
  readonly element: HTMLInputElement;

  constructor(name: string, onType: (raw: string) => void) {
    const input = document.createElement('input');
    input.type = 'text';
    input.value = name;
    input.maxLength = NAME_MAX_LENGTH;
    input.autocomplete = 'off';
    input.autocapitalize = 'characters';
    input.spellcheck = false;
    input.enterKeyHint = 'done';
    input.setAttribute('aria-label', 'Your name');
    // A phone zooms in on a box whose letters are smaller than 16 pixels.
    input.style.cssText =
      'position:absolute;margin:0;padding:0;border:0;opacity:0;font-size:16px;text-align:center;';
    input.addEventListener('input', () => onType(input.value));
    this.element = input;
  }

  /** Puts it over a place on the page, `box` being from the corner of the element it is in. */
  place(box: {
    readonly x: number;
    readonly y: number;
    readonly width: number;
    readonly height: number;
  }): void {
    const { style } = this.element;
    style.left = `${box.x}px`;
    style.top = `${box.y}px`;
    style.width = `${box.width}px`;
    style.height = `${box.height}px`;
  }

  remove(): void {
    this.element.remove();
  }
}
