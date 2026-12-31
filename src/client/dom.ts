type Props = Record<string, string | number | boolean | ((event: Event) => void) | undefined>;

/** Creates an element. Text children are always inserted as text, never HTML. */
export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Props = {},
  ...children: (Node | string)[]
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (typeof value === 'function') node.addEventListener(key, value);
    else if (value === true) node.setAttribute(key, '');
    else if (value !== undefined && value !== false) node.setAttribute(key, String(value));
  }
  node.append(...children);
  return node;
}

export function find<T extends HTMLElement = HTMLElement>(selector: string, root: ParentNode = document): T {
  const node = root.querySelector<T>(selector);
  if (!node) throw new Error(`Missing element: ${selector}`);
  return node;
}

const paths = {
  up: 'm18 15-6-6-6 6',
  down: 'm6 9 6 6 6-6',
  left: 'm15 18-6-6 6-6',
  right: 'm9 18 6-6-6-6',
  close: 'M18 6 6 18M6 6l12 12',
  grip: 'M9 5h.01M9 12h.01M9 19h.01M15 5h.01M15 12h.01M15 19h.01',
  rotate: 'M21 12a9 9 0 1 1-9-9c2.520 0 4.930 1 6.740 2.740L21 8M21 3v5h-5',
  copy: 'M8 8h12v12H8zM16 8V4H4v12h4',
};

export function icon(name: keyof typeof paths, size = 20): SVGSVGElement {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  const attributes = {
    viewBox: '0 0 24 24',
    width: size,
    height: size,
    fill: 'none',
    stroke: 'currentColor',
    'stroke-width': name === 'grip' ? 3 : 2,
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
    'aria-hidden': 'true',
  };
  for (const [key, value] of Object.entries(attributes)) svg.setAttribute(key, String(value));
  const path = document.createElementNS(ns, 'path');
  path.setAttribute('d', paths[name]);
  svg.append(path);
  return svg;
}

export function iconButton(name: keyof typeof paths, label: string, onClick: () => void): HTMLButtonElement {
  return el('button', { type: 'button', class: 'icon-btn', 'aria-label': label, title: label, click: onClick }, icon(name));
}

let toasts: HTMLElement | undefined;

export function toast(message: string): void {
  if (!toasts) {
    toasts = el('div', { class: 'toasts', role: 'status' });
    document.body.append(toasts);
  }
  const node = el('div', { class: 'toast' }, message);
  toasts.append(node);
  setTimeout(() => node.remove(), 3500);
}

export async function copyText(text: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
    toast('Copied');
  } catch {
    toast('Your browser blocked copying. Select the text and copy it yourself.');
  }
}

export function downloadBlob(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  el('a', { href: url, download: name }).click();
  // The browser needs the URL for a moment after the click.
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

/** Wires every [data-copy="selector"] button to copy that element's text. */
export function wireCopyButtons(root: ParentNode = document): void {
  for (const button of root.querySelectorAll<HTMLElement>('[data-copy]')) {
    button.addEventListener('click', () => {
      const source = find(button.dataset.copy!, document);
      const text = source instanceof HTMLTextAreaElement || source instanceof HTMLInputElement ? source.value : source.textContent;
      if (text) void copyText(text);
      else toast('There is nothing to copy yet');
    });
  }
}
