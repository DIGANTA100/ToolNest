import type { Placement } from '@/lib/pdf/stamp';
import { el, iconButton } from './dom';

interface Item {
  page: number;
  picture: number;
  /** Left, top and width as shares of the sheet. */
  x: number;
  y: number;
  width: number;
  /** Width divided by height, in real size. */
  shape: number;
  node: HTMLElement;
}

interface PlacerOptions {
  /** Web address of the picture with this number. */
  source: (picture: number) => string;
  onChange: () => void;
}

const clamp = (value: number, low: number, high: number) => Math.min(Math.max(value, low), Math.max(low, high));

/** Pictures that can be moved and resized on top of a page, by pointer or keyboard. */
export function createPlacer(layer: HTMLElement, { source, onChange }: PlacerOptions) {
  let items: Item[] = [];
  let page = 1;

  /** Height as a share of the sheet. */
  const heightOf = (item: Item) => {
    const box = layer.getBoundingClientRect();
    return box.height === 0 ? 0 : (item.width * box.width) / item.shape / box.height;
  };

  function place(item: Item) {
    item.width = clamp(item.width, 0.03, 1);
    const height = heightOf(item);
    if (height > 1) item.width /= height;
    item.x = clamp(item.x, 0, 1 - item.width);
    item.y = clamp(item.y, 0, 1 - Math.min(1, height));
    Object.assign(item.node.style, { left: `${item.x * 100}%`, top: `${item.y * 100}%`, width: `${item.width * 100}%`, aspectRatio: String(item.shape) });
  }

  function remove(item: Item) {
    items = items.filter((other) => other !== item);
    item.node.remove();
    onChange();
  }

  function drag(item: Item, down: PointerEvent) {
    if (down.button !== 0) return;
    const target = down.target as HTMLElement;
    if (target.closest('button')) return;
    down.preventDefault();
    item.node.focus({ preventScroll: true });
    item.node.setPointerCapture(down.pointerId);
    const resizing = target.classList.contains('placed-handle');
    const box = layer.getBoundingClientRect();
    const start = { x: item.x, y: item.y, width: item.width };
    const move = (event: PointerEvent) => {
      const dx = (event.clientX - down.clientX) / box.width;
      const dy = (event.clientY - down.clientY) / box.height;
      if (resizing) item.width = Math.min(start.width + dx, 1 - item.x);
      else [item.x, item.y] = [start.x + dx, start.y + dy];
      place(item);
    };
    const end = () => {
      item.node.removeEventListener('pointermove', move);
      item.node.removeEventListener('pointerup', end);
      item.node.removeEventListener('pointercancel', end);
      onChange();
    };
    item.node.addEventListener('pointermove', move);
    item.node.addEventListener('pointerup', end);
    item.node.addEventListener('pointercancel', end);
  }

  function press(item: Item, event: KeyboardEvent) {
    if (event.target !== item.node) return;
    const step = event.shiftKey ? 0.05 : 0.01;
    if (event.key === 'ArrowLeft') item.x -= step;
    else if (event.key === 'ArrowRight') item.x += step;
    else if (event.key === 'ArrowUp') item.y -= step;
    else if (event.key === 'ArrowDown') item.y += step;
    else if (event.key === '+' || event.key === '=') item.width += step;
    else if (event.key === '-') item.width -= step;
    else if (event.key === 'Delete' || event.key === 'Backspace') {
      event.preventDefault();
      remove(item);
      return;
    } else return;
    event.preventDefault();
    place(item);
    onChange();
  }

  function add(entry: Omit<Item, 'node'>): Item {
    const node = el(
      'div',
      { class: 'placed', tabindex: '0', role: 'group', 'aria-label': 'Placed picture. Arrow keys move it, plus and minus change its size, Delete removes it.' },
      el('img', { src: source(entry.picture), alt: '', draggable: 'false' }),
      el('span', { class: 'placed-handle' }),
    );
    const item: Item = { ...entry, node };
    node.append(iconButton('close', 'Remove', () => remove(item)));
    node.addEventListener('pointerdown', (event) => drag(item, event));
    node.addEventListener('keydown', (event) => press(item, event));
    node.hidden = item.page !== page;
    layer.append(node);
    items.push(item);
    place(item);
    return item;
  }

  return {
    add(picture: number, shape: number, width: number) {
      // Every new one sits a little lower, so none hides another.
      const shift = (items.filter((item) => item.page === page).length % 5) * 0.06;
      const item = add({ page, picture, shape, width, x: 0.5 - width / 2, y: 0.62 + shift });
      item.node.focus({ preventScroll: true });
      item.node.scrollIntoView({ block: 'center' });
      onChange();
    },
    /** Puts the items of the current page on every other page. */
    repeat(total: number) {
      const here = items.filter((item) => item.page === page);
      for (let number = 1; number <= total; number += 1) {
        if (number === page) continue;
        items.filter((item) => item.page === number).forEach((item) => item.node.remove());
        items = items.filter((item) => item.page !== number);
        for (const { picture, shape, width, x, y } of here) add({ page: number, picture, shape, width, x, y });
      }
      onChange();
    },
    show(number: number) {
      page = number;
      for (const item of items) {
        item.node.hidden = item.page !== page;
        if (!item.node.hidden) place(item);
      }
    },
    clear() {
      items.forEach((item) => item.node.remove());
      items = [];
      page = 1;
    },
    countOn: (number: number) => items.filter((item) => item.page === number).length,
    get count() {
      return items.length;
    },
    /** `shapeOf` gives the width divided by the height of a page. */
    placements: (shapeOf: (page: number) => number): Placement[] =>
      items.map((item) => ({ page: item.page, picture: item.picture, x: item.x, y: item.y, width: item.width, height: (item.width * shapeOf(item.page)) / item.shape })),
  };
}
