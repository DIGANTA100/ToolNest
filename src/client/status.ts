import { explain } from '@/lib/errors';
import { formatBytes } from '@/lib/format';

export type Tone = 'info' | 'good' | 'warn' | 'error';

/** A message box that shows one thing at a time. */
export function statusBox(node: HTMLElement) {
  const say = (tone: Tone, ...content: (Node | string)[]) => {
    node.className = `message ${tone === 'info' ? '' : `message-${tone}`}`;
    node.replaceChildren(...content);
    node.hidden = false;
  };
  return {
    say,
    fail: (error: unknown) => say('error', explain(error)),
    clear: () => {
      node.hidden = true;
      node.replaceChildren();
    },
  };
}

/**
 * Connects a button to a hidden file input and hands over the chosen file.
 * Also accepts a file dropped on `target`.
 */
export function wireFileButton(
  button: HTMLElement,
  input: HTMLInputElement,
  onFile: (file: File) => void,
  options: { maxBytes?: number; onTooLarge?: (message: string) => void; target?: HTMLElement } = {},
): void {
  const take = (file: File | undefined) => {
    if (!file) return;
    if (options.maxBytes && file.size > options.maxBytes) {
      options.onTooLarge?.(`This file is ${formatBytes(file.size)}. The largest file this page can handle is ${formatBytes(options.maxBytes)}.`);
      return;
    }
    onFile(file);
  };
  button.addEventListener('click', () => input.click());
  input.addEventListener('change', () => {
    const file = input.files?.[0];
    take(file);
    input.value = '';
  });
  const { target } = options;
  target?.addEventListener('dragover', (event) => {
    if (event.dataTransfer?.types.includes('Files')) event.preventDefault();
  });
  target?.addEventListener('drop', (event) => {
    if (!event.dataTransfer?.files.length) return;
    event.preventDefault();
    take(event.dataTransfer.files[0]);
  });
}

/** Runs `update` now and after every change in the form. */
export function live(form: HTMLElement, update: () => void): void {
  form.addEventListener('input', update);
  form.addEventListener('submit', (event) => event.preventDefault());
  update();
}
