import { moveBox, resizeBox, type Box, type Size } from '@/lib/image/crop';
import { el, iconButton } from './dom';

interface Area {
  box: Box;
  node: HTMLElement;
}

/** Any number of frames on a picture. A frame is drawn, moved and resized by pointer or keyboard. */
export function createAreas(layer: HTMLElement, onChange: () => void) {
  let areas: Area[] = [];
  let bounds: Size = { width: 1, height: 1 };

  function place(area: Area, box: Box) {
    area.box = box;
    Object.assign(area.node.style, {
      left: `${(box.x / bounds.width) * 100}%`,
      top: `${(box.y / bounds.height) * 100}%`,
      width: `${(box.width / bounds.width) * 100}%`,
      height: `${(box.height / bounds.height) * 100}%`,
    });
  }

  function remove(area: Area) {
    areas = areas.filter((other) => other !== area);
    area.node.remove();
    number();
    onChange();
  }

  const number = () =>
    areas.forEach(({ node }, index) =>
      node.setAttribute('aria-label', `Area ${index + 1}. Arrow keys move it, Shift with the arrow keys changes its size, Delete removes it.`),
    );

  /** Follows the pointer until it is lifted. Distances are in picture pixels. */
  function follow(target: HTMLElement, down: PointerEvent, step: (dx: number, dy: number) => void, done = () => {}) {
    down.preventDefault();
    target.setPointerCapture(down.pointerId);
    const scale = bounds.width / layer.getBoundingClientRect().width;
    const move = (event: PointerEvent) => {
      step((event.clientX - down.clientX) * scale, (event.clientY - down.clientY) * scale);
      onChange();
    };
    const end = () => {
      target.removeEventListener('pointermove', move);
      target.removeEventListener('pointerup', end);
      target.removeEventListener('pointercancel', end);
      done();
    };
    target.addEventListener('pointermove', move);
    target.addEventListener('pointerup', end);
    target.addEventListener('pointercancel', end);
  }

  function create(box: Box): Area {
    const node = el('div', { class: 'area', tabindex: '0', role: 'group' }, el('span', { class: 'placed-handle' }));
    const area: Area = { box, node };
    node.append(iconButton('close', 'Remove this area', () => remove(area)));
    node.addEventListener('pointerdown', (down) => {
      const target = down.target as HTMLElement;
      if (down.button !== 0 || target.closest('button')) return;
      down.stopPropagation();
      node.focus({ preventScroll: true });
      const start = area.box;
      const resizing = target.classList.contains('placed-handle');
      follow(node, down, (dx, dy) => place(area, resizing ? resizeBox(start, 'se', dx, dy, bounds, null) : moveBox(start, dx, dy, bounds)));
    });
    node.addEventListener('keydown', (event) => {
      if (event.target !== node) return;
      if (event.key === 'Delete' || event.key === 'Backspace') {
        event.preventDefault();
        remove(area);
        return;
      }
      const directions: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
      const direction = directions[event.key];
      if (!direction) return;
      event.preventDefault();
      const step = Math.max(1, Math.round(Math.max(bounds.width, bounds.height) / 100));
      const [dx, dy] = direction.map((value) => value * step);
      place(area, event.shiftKey ? resizeBox(area.box, dx ? 'e' : 's', dx, dy, bounds, null) : moveBox(area.box, dx, dy, bounds));
      onChange();
    });
    layer.append(node);
    areas.push(area);
    place(area, box);
    number();
    return area;
  }

  // Dragging on a free part of the picture draws a new frame.
  layer.addEventListener('pointerdown', (down) => {
    if (down.button !== 0 || down.target !== layer) return;
    const frame = layer.getBoundingClientRect();
    const scale = bounds.width / frame.width;
    const x = (down.clientX - frame.left) * scale;
    const y = (down.clientY - frame.top) * scale;
    let area: Area | null = null;
    follow(
      layer,
      down,
      (dx, dy) => {
        // A tap or a tiny movement is not a new frame.
        if (!area && Math.hypot(dx, dy) < 6 * scale) return;
        const right = Math.min(Math.max(x + dx, 0), bounds.width);
        const bottom = Math.min(Math.max(y + dy, 0), bounds.height);
        const box = { x: Math.min(x, right), y: Math.min(y, bottom), width: Math.max(1, Math.abs(right - x)), height: Math.max(1, Math.abs(bottom - y)) };
        if (area) place(area, box);
        else area = create(box);
      },
      () => {
        area?.node.focus({ preventScroll: true });
      },
    );
  });

  return {
    /** Starts again on a picture of this size. */
    reset(size: Size) {
      for (const { node } of areas) node.remove();
      areas = [];
      bounds = { width: size.width, height: size.height };
    },
    /** Adds a frame in the middle, for the keyboard and for small screens. */
    add() {
      const side = Math.min(bounds.width, bounds.height) * 0.3;
      const shift = (areas.length % 6) * side * 0.15;
      const box = { x: (bounds.width - side) / 2 + shift, y: (bounds.height - side) / 2 + shift, width: side, height: side };
      create(moveBox(box, 0, 0, bounds)).node.focus({ preventScroll: true });
      onChange();
    },
    get boxes(): Box[] {
      return areas.map(({ box }) => box);
    },
  };
}
