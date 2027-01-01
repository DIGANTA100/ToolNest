import { describeColor, type Rgb } from '@/lib/color';
import { copyText, el } from './dom';

/** One row with a copy button for every way to write a colour. */
export const colourRows = (colour: Rgb): HTMLElement[] =>
  describeColor(colour).map(([name, value]) =>
    el(
      'div',
      {},
      el('span', { class: 'value-name' }, name),
      el('strong', {}, value),
      el('button', { type: 'button', class: 'btn btn-small', 'aria-label': `Copy ${name}`, click: () => void copyText(value) }, 'Copy'),
    ),
  );
