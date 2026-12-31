interface SortableOptions {
  /** Part of an item that starts a drag. */
  handle: string;
  /** Whether a finger can drag. Off where dragging would stop page scrolling. */
  touch: boolean;
  onSort: () => void;
}

/** Lets the children of `list` be reordered by dragging. */
export function makeSortable(list: HTMLElement, { handle, touch, onSort }: SortableOptions): void {
  list.addEventListener('pointerdown', (down) => {
    const target = down.target as HTMLElement;
    if (down.button !== 0 || (down.pointerType === 'touch' && !touch) || !target.closest(handle)) return;
    const item = target.closest<HTMLElement>('li');
    if (!item || item.parentElement !== list) return;
    down.preventDefault();

    const before = [...list.children].indexOf(item);
    let moving = false;

    const move = (event: PointerEvent) => {
      if (!moving && Math.hypot(event.clientX - down.clientX, event.clientY - down.clientY) < 5) return;
      moving = true;
      item.classList.add('is-dragging');
      if (event.clientY < 90) window.scrollBy(0, -12);
      if (event.clientY > window.innerHeight - 60) window.scrollBy(0, 12);

      const over = document.elementFromPoint(event.clientX, event.clientY)?.closest('li');
      if (!over || over === item || over.parentElement !== list) return;
      const items = [...list.children];
      const forward = items.indexOf(over) > items.indexOf(item);
      over.insertAdjacentElement(forward ? 'afterend' : 'beforebegin', item);
    };
    const end = () => {
      item.classList.remove('is-dragging');
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
      if ([...list.children].indexOf(item) !== before) onSort();
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
  });
}
