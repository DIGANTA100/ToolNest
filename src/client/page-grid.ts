import type { PagePlan } from '@/lib/pdf/pages';
import { el, iconButton } from './dom';
import { readBytes } from './pdf-job';
import { lazyThumbnails, openPdf } from './pdf-view';
import { makeSortable } from './sortable';

interface Card {
  page: number;
  rotate: number;
  node: HTMLElement;
  preview: HTMLElement;
}

interface GridOptions {
  /** Allows moving, copying and removing pages, not only turning them. */
  edit: boolean;
  onChange?: () => void;
}

/** A grid of page previews for one PDF. */
export function createPageGrid(grid: HTMLElement, { edit, onChange }: GridOptions) {
  let cards: Card[] = [];
  let thumbnails: ReturnType<typeof lazyThumbnails> | undefined;
  let total = 0;
  let opening = 0;
  const drawn = new Map<number, HTMLCanvasElement>();

  const turnPreview = (card: Card) => {
    const canvas = card.preview.querySelector('canvas');
    if (canvas) canvas.style.transform = `rotate(${card.rotate}deg) scale(${card.rotate % 180 === 0 ? 1 : 0.7})`;
  };

  const showPreview = (card: Card) => {
    const source = drawn.get(card.page);
    if (!source) return;
    const copy = el('canvas', { width: source.width, height: source.height, 'aria-hidden': 'true' });
    copy.getContext('2d')?.drawImage(source, 0, 0);
    card.preview.replaceChildren(copy);
    turnPreview(card);
  };

  const label = (card: Card, position: number) => {
    const text = card.node.querySelector('.page-label')!;
    text.textContent = edit && position + 1 !== card.page ? `${position + 1} (was ${card.page})` : `Page ${card.page}`;
  };

  const refresh = () => {
    cards.forEach(label);
    onChange?.();
  };

  const turn = (card: Card, angle: number) => {
    // The angle keeps growing so the preview always turns the short way.
    card.rotate += angle;
    turnPreview(card);
  };

  const move = (card: Card, step: number) => {
    const from = cards.indexOf(card);
    const to = from + step;
    if (to < 0 || to >= cards.length) return;
    const focused = document.activeElement as HTMLElement | null;
    const neighbour = cards[to].node;
    neighbour.insertAdjacentElement(step > 0 ? 'afterend' : 'beforebegin', card.node);
    cards.splice(from, 1);
    cards.splice(to, 0, card);
    focused?.focus();
    refresh();
  };

  const remove = (card: Card) => {
    const index = cards.indexOf(card);
    cards.splice(index, 1);
    card.node.remove();
    cards[Math.min(index, cards.length - 1)]?.node.querySelector('button')?.focus();
    refresh();
  };

  const copy = (card: Card) => {
    const twin = createCard(card.page, card.rotate);
    card.node.insertAdjacentElement('afterend', twin.node);
    cards.splice(cards.indexOf(card) + 1, 0, twin);
    refresh();
  };

  function createCard(page: number, rotate = 0): Card {
    const preview = el('div', { class: 'page-preview' }, el('span', { class: 'muted' }, '…'));
    const tools = el('div', { class: 'page-tools' });
    const node = el('li', { class: 'page-card' }, preview, el('span', { class: 'page-label' }), tools);
    const card: Card = { page, rotate, node, preview };
    if (edit) tools.append(iconButton('left', `Move page ${page} back`, () => move(card, -1)));
    tools.append(iconButton('rotate', `Turn page ${page} right`, () => (turn(card, 90), onChange?.())));
    if (edit) {
      tools.append(
        iconButton('copy', `Duplicate page ${page}`, () => copy(card)),
        iconButton('close', `Delete page ${page}`, () => remove(card)),
        iconButton('right', `Move page ${page} forward`, () => move(card, 1)),
      );
    } else {
      tools.style.justifyContent = 'center';
    }
    if (drawn.has(page)) showPreview(card);
    else thumbnails?.watch(node, page);
    return card;
  }

  function fill() {
    cards = Array.from({ length: total }, (_, index) => createCard(index + 1));
    grid.replaceChildren(...cards.map((card) => card.node));
    refresh();
  }

  function close() {
    opening += 1;
    thumbnails?.close();
    thumbnails = undefined;
    drawn.clear();
    cards = [];
    total = 0;
    grid.replaceChildren();
  }

  if (edit) {
    grid.classList.add('is-sortable');
    makeSortable(grid, {
      handle: '.page-preview',
      // On a phone a finger must be able to scroll the page over the previews.
      touch: false,
      onSort: () => {
        cards = [...grid.children].map((node) => cards.find((card) => card.node === node)!);
        refresh();
      },
    });
  }

  return {
    async open(file: File) {
      close();
      const ticket = opening;
      const pdf = await openPdf(await readBytes(file));
      if (ticket !== opening) {
        void pdf.loadingTask.destroy();
        return;
      }
      total = pdf.numPages;
      thumbnails = lazyThumbnails(pdf, (page, canvas) => {
        drawn.set(page, canvas);
        cards.filter((card) => card.page === page).forEach(showPreview);
      });
      fill();
    },
    close,
    /** Puts every page back the way it was in the file. */
    restore: fill,
    turnAll(angle: number) {
      cards.forEach((card) => turn(card, angle));
      onChange?.();
    },
    plan: (): PagePlan[] => cards.map(({ page, rotate }) => ({ page, rotate: ((rotate % 360) + 360) % 360 })),
  };
}
