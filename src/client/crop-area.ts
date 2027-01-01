import { releaseCanvas } from '@/lib/image/canvas';
import { drawTurned, moveBox, resizeBox, startBox, turnedSize, wholePixels, type Box, type Handle, type Size, type Turn } from '@/lib/image/crop';
import { find } from './dom';

const upright = (): Turn => ({ quarter: 0, flipX: false, flipY: false });

/** Connects CropStage.astro: a frame that is moved and resized by pointer or keyboard. */
export function createCropArea(root: HTMLElement, onChange: () => void) {
  const canvas = find<HTMLCanvasElement>('[data-canvas]', root);
  const node = find('[data-box]', root);

  let image: ImageBitmap | null = null;
  let turn = upright();
  let ratio: number | null = null;
  let bounds: Size = { width: 1, height: 1 };
  let box: Box = { x: 0, y: 0, width: 1, height: 1 };

  function set(next: Box) {
    box = next;
    const percent = (value: number, total: number) => `${(value / total) * 100}%`;
    node.style.left = percent(box.x, bounds.width);
    node.style.top = percent(box.y, bounds.height);
    node.style.width = percent(box.width, bounds.width);
    node.style.height = percent(box.height, bounds.height);
    onChange();
  }

  function draw() {
    if (!image) return;
    bounds = turnedSize(image, turn);
    const scale = Math.min(1, 1400 / Math.max(bounds.width, bounds.height));
    const preview = drawTurned(image, turn, { x: 0, y: 0, ...bounds }, scale);
    canvas.width = preview.width;
    canvas.height = preview.height;
    canvas.getContext('2d')!.drawImage(preview, 0, 0);
    releaseCanvas(preview);
    set(startBox(bounds, ratio));
  }

  node.addEventListener('pointerdown', (down) => {
    if (down.button !== 0) return;
    down.preventDefault();
    node.focus({ preventScroll: true });
    node.setPointerCapture(down.pointerId);
    const handle = (down.target as HTMLElement).dataset.handle as Handle | undefined;
    const start = box;
    const scale = bounds.width / canvas.getBoundingClientRect().width;
    const move = (event: PointerEvent) => {
      const dx = (event.clientX - down.clientX) * scale;
      const dy = (event.clientY - down.clientY) * scale;
      set(handle ? resizeBox(start, handle, dx, dy, bounds, ratio) : moveBox(start, dx, dy, bounds));
    };
    const end = () => {
      node.removeEventListener('pointermove', move);
      node.removeEventListener('pointerup', end);
      node.removeEventListener('pointercancel', end);
    };
    node.addEventListener('pointermove', move);
    node.addEventListener('pointerup', end);
    node.addEventListener('pointercancel', end);
  });

  node.addEventListener('keydown', (event) => {
    const directions: Record<string, [number, number]> = {
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
    };
    const direction = directions[event.key];
    if (!direction) return;
    event.preventDefault();
    const step = Math.max(1, Math.round(Math.max(bounds.width, bounds.height) / 100));
    const [dx, dy] = direction.map((value) => value * step);
    set(event.shiftKey ? resizeBox(box, dx ? 'e' : 's', dx, dy, bounds, ratio) : moveBox(box, dx, dy, bounds));
  });

  for (const button of root.querySelectorAll<HTMLElement>('[data-turn]')) {
    button.addEventListener('click', () => {
      turn = {
        quarter: ((turn.quarter + Number(button.dataset.turn) + 4) % 4) as Turn['quarter'],
        // A quarter turn swaps the two mirror directions.
        flipX: turn.flipY,
        flipY: turn.flipX,
      };
      draw();
    });
  }
  for (const button of root.querySelectorAll<HTMLElement>('[data-flip]')) {
    button.addEventListener('click', () => {
      const side = button.dataset.flip as 'flipX' | 'flipY';
      turn = { ...turn, [side]: !turn[side] };
      draw();
    });
  }

  return {
    set,
    /** Keeps the picture; `reset` shows it. */
    load(next: ImageBitmap) {
      image?.close();
      image = next;
    },
    reset() {
      turn = upright();
      draw();
    },
    /** A new shape starts again with the largest frame. */
    setRatio(next: number | null) {
      ratio = next;
      if (image) set(startBox(bounds, ratio));
    },
    /** The frame in whole pixels of the turned picture. */
    area: () => wholePixels(box, bounds),
    get image() {
      return image;
    },
    get turn() {
      return turn;
    },
    get box() {
      return box;
    },
    get bounds() {
      return bounds;
    },
    get ratio() {
      return ratio;
    },
  };
}
