import { explain, UserError } from '@/lib/errors';
import { kindLabels, readKind, type FileKind } from '@/lib/file-type';
import { formatBytes, plural, sizeChange, uniqueNames } from '@/lib/format';
import type { Progress } from '@/workers/protocol';
import { downloadBlob, el, find, icon, iconButton, toast } from './dom';
import { makeSortable } from './sortable';

export interface FileItem {
  file: File;
  kind: FileKind;
  /** Extra facts such as "12 pages". */
  meta?: string;
  /** Set when this file can't be used. */
  error?: string;
}

export interface OutputFile {
  name: string;
  blob: Blob;
  /** Size of the input, shown as a before and after comparison. */
  before?: number;
  note?: string;
}

export interface ToolResult {
  files: OutputFile[];
  title?: string;
  note?: string;
}

export interface RunContext {
  items: FileItem[];
  options: FormData;
  signal: AbortSignal;
  progress: Progress;
}

export interface FileToolConfig {
  accept: FileKind[];
  minFiles?: number;
  /** Shows picture previews in the file list. */
  thumbnails?: boolean;
  /** Name for the "download all" file. */
  zipName?: string;
  /** Checks a file after it is added. Return facts to show, or throw. */
  inspect?: (item: FileItem) => Promise<string | void>;
  /** Called when the set of usable files changes. */
  onChange?: (items: FileItem[]) => void;
  run: (context: RunContext) => Promise<ToolResult>;
}

export interface FileTool {
  root: HTMLElement;
  form: HTMLFormElement;
  showError: (message: string) => void;
  clearResult: () => void;
}

/** Bytes that a device can usually hold several copies of without trouble. */
function comfortableSize(): number {
  const memory = (navigator as { deviceMemory?: number }).deviceMemory ?? 4;
  return memory * 40 * 1024 * 1024;
}

/** Connects the shared file tool markup (FileTool.astro) to a tool's logic. */
export function createFileTool(root: HTMLElement, config: FileToolConfig): FileTool {
  const input = find<HTMLInputElement>('input[type="file"]', root);
  const dropzone = find('[data-dropzone]', root);
  const work = find('[data-work]', root);
  const list = find('[data-file-list]', root);
  const notice = find('[data-notice]', root);
  const form = find<HTMLFormElement>('[data-form]', root);
  const progressBox = find('[data-progress]', root);
  const bar = find<HTMLProgressElement>('progress', progressBox);
  const progressLabel = find('[data-progress-label]', progressBox);
  const errorBox = find('[data-error]', root);
  const resultBox = find('[data-result]', root);
  const runButton = find<HTMLButtonElement>('[data-run]', root);

  const multiple = input.multiple;
  const sortable = list.classList.contains('is-sortable');
  const rows = new Map<HTMLElement, FileItem>();
  const previews = new Map<FileItem, string>();
  let items: FileItem[] = [];
  let controller: AbortController | null = null;

  const usable = () => items.filter((item) => !item.error);

  const showError = (message: string) => {
    errorBox.textContent = message;
    errorBox.hidden = !message;
  };

  const clearResult = () => {
    resultBox.hidden = true;
    resultBox.replaceChildren();
  };

  function dropPreview(item: FileItem) {
    const url = previews.get(item);
    if (url) URL.revokeObjectURL(url);
    previews.delete(item);
  }

  function renderRow(item: FileItem, index: number): HTMLElement {
    const lead = el('span', { class: 'file-lead' });
    if (sortable) lead.append(icon('grip'));
    if (config.thumbnails && !item.error && item.kind !== 'heic') {
      if (!previews.has(item)) previews.set(item, URL.createObjectURL(item.file));
      lead.append(el('img', { class: 'file-thumb', src: previews.get(item)!, alt: '', loading: 'lazy' }));
    }
    const facts = [formatBytes(item.file.size), item.meta].filter(Boolean).join(', ');
    const info = el(
      'span',
      {},
      el('span', { class: 'file-name', title: item.file.name }, item.file.name),
      el('span', { class: 'file-meta' }, item.error ?? facts),
    );
    const buttons = el('span', { class: 'file-buttons' });
    if (sortable && items.length > 1) {
      const up = iconButton('up', `Move ${item.file.name} up`, () => shift(index, -1));
      const down = iconButton('down', `Move ${item.file.name} down`, () => shift(index, 1));
      up.disabled = index === 0;
      down.disabled = index === items.length - 1;
      buttons.append(up, down);
    }
    buttons.append(iconButton('close', `Remove ${item.file.name}`, () => remove(item)));
    const row = el('li', { class: `file-row${item.error ? ' has-error' : ''}` }, lead, info, buttons);
    rows.set(row, item);
    return row;
  }

  function render() {
    rows.clear();
    list.replaceChildren(...items.map(renderRow));
    dropzone.hidden = items.length > 0;
    work.hidden = items.length === 0;
    const total = items.reduce((sum, item) => sum + item.file.size, 0);
    notice.hidden = total <= comfortableSize();
    notice.textContent = `These files add up to ${formatBytes(total)}. A device with little memory may be slow or run out. If that happens, use fewer files at once.`;
    runButton.disabled = usable().length === 0;
  }

  function changed() {
    render();
    clearResult();
    showError('');
    config.onChange?.(usable());
  }

  function shift(index: number, step: number) {
    const [item] = items.splice(index, 1);
    items.splice(index + step, 0, item);
    changed();
    const row = list.children[index + step];
    const buttons = [...row.querySelectorAll<HTMLButtonElement>('button')];
    const same = buttons[step < 0 ? 0 : 1];
    (same.disabled ? buttons[step < 0 ? 1 : 0] : same).focus();
  }

  function remove(item: FileItem) {
    dropPreview(item);
    items = items.filter((other) => other !== item);
    changed();
    if (items.length === 0) input.focus();
  }

  async function check(file: File): Promise<FileItem> {
    if (file.size === 0) throw new UserError(`“${file.name}” is empty.`);
    const kind = await readKind(file);
    if (!kind || !config.accept.includes(kind)) {
      const wanted = config.accept.map((item) => kindLabels[item]).join(', ');
      throw new UserError(`“${file.name}” can’t be used here. Choose a file of this type: ${wanted}.`);
    }
    const item: FileItem = { file, kind };
    try {
      item.meta = (await config.inspect?.(item)) ?? undefined;
    } catch (error) {
      item.error = explain(error);
    }
    return item;
  }

  async function add(files: File[]) {
    if (files.length === 0 || controller) return;
    const problems: string[] = [];
    const chosen = multiple ? files : files.slice(0, 1);
    root.setAttribute('aria-busy', 'true');
    // Otherwise a quick click would still work on the old files.
    runButton.disabled = true;
    const added: FileItem[] = [];
    for (const file of chosen) {
      try {
        added.push(await check(file));
      } catch (error) {
        problems.push(explain(error));
      }
    }
    root.removeAttribute('aria-busy');
    runButton.disabled = usable().length === 0;
    if (added.length > 0) {
      if (!multiple) items.forEach(dropPreview);
      items = multiple ? [...items, ...added] : added;
      changed();
    }
    if (problems.length > 0) showError(problems.join(' '));
    else if (!multiple && files.length > 1) toast('This tool works on one file at a time, so only the first was added');
  }

  function reset() {
    controller?.abort();
    items.forEach(dropPreview);
    items = [];
    changed();
    input.focus();
  }

  function showResult({ files, title, note }: ToolResult) {
    const names = uniqueNames(files.map((file) => file.name));
    const total = files.reduce((sum, file) => sum + file.blob.size, 0);
    resultBox.replaceChildren(el('p', { class: 'result-title' }, title ?? 'Your file is ready'));
    if (note) resultBox.append(el('p', {}, note));

    const describe = (file: OutputFile) =>
      [file.before === undefined ? formatBytes(file.blob.size) : sizeChange(file.before, file.blob.size), file.note]
        .filter(Boolean)
        .join('. ');

    if (files.length > 1) {
      const zipButton = el('button', { type: 'button', class: 'btn btn-primary', 'data-download-zip': true }, `Download all as ZIP (${formatBytes(total)})`);
      zipButton.addEventListener('click', async () => {
        zipButton.disabled = true;
        try {
          const { zipFiles } = await import('./zip');
          const blob = await zipFiles(files.map((file, index) => ({ name: names[index], blob: file.blob })));
          downloadBlob(blob, config.zipName ?? 'toolnest-files.zip');
        } catch (error) {
          showError(explain(error));
        }
        zipButton.disabled = false;
      });
      resultBox.append(el('div', { class: 'actions' }, zipButton));
    }

    resultBox.append(
      el(
        'ul',
        { class: 'result-list' },
        ...files.map((file, index) =>
          el(
            'li',
            { class: 'result-row' },
            el(
              'span',
              { class: 'result-info' },
              el('span', { class: 'file-name', title: names[index] }, names[index]),
              el('span', { class: 'file-meta' }, describe(file)),
            ),
            el(
              'button',
              {
                type: 'button',
                class: files.length > 1 ? 'btn btn-small' : 'btn btn-primary',
                'data-download': true,
                'aria-label': `Download ${names[index]}`,
                click: () => downloadBlob(file.blob, names[index]),
              },
              'Download',
            ),
          ),
        ),
      ),
    );
    resultBox.hidden = false;
    resultBox.focus({ preventScroll: true });
    resultBox.scrollIntoView({ block: 'nearest' });
  }

  async function start() {
    if (controller) return;
    const ready = usable();
    const minimum = config.minFiles ?? 1;
    if (ready.length < minimum) {
      showError(`Add at least ${plural(minimum, 'file')} to continue.`);
      return;
    }
    showError('');
    clearResult();
    controller = new AbortController();
    const { signal } = controller;
    runButton.disabled = true;
    progressBox.hidden = false;
    bar.removeAttribute('value');
    progressLabel.textContent = 'Getting ready…';
    try {
      const result = await config.run({
        items: ready,
        options: new FormData(form),
        signal,
        progress: (fraction, label) => {
          if (signal.aborted) return;
          bar.value = Math.min(1, fraction);
          progressLabel.textContent = label ?? `${Math.round(Math.min(1, fraction) * 100)}% done`;
        },
      });
      signal.throwIfAborted();
      showResult(result);
    } catch (error) {
      if (signal.aborted) toast('Cancelled');
      else showError(explain(error));
    } finally {
      controller = null;
      progressBox.hidden = true;
      runButton.disabled = usable().length === 0;
    }
  }

  input.addEventListener('change', () => {
    void add([...(input.files ?? [])]);
    input.value = '';
  });
  find('[data-add]', root).addEventListener('click', () => input.click());
  find('[data-reset]', root).addEventListener('click', reset);
  find('[data-cancel]', root).addEventListener('click', () => controller?.abort());
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    void start();
  });

  root.addEventListener('dragover', (event) => {
    if (!event.dataTransfer?.types.includes('Files')) return;
    event.preventDefault();
    dropzone.classList.add('is-over');
  });
  root.addEventListener('dragleave', (event) => {
    if (!root.contains(event.relatedTarget as Node | null)) dropzone.classList.remove('is-over');
  });
  root.addEventListener('drop', (event) => {
    event.preventDefault();
    dropzone.classList.remove('is-over');
    void add([...(event.dataTransfer?.files ?? [])]);
  });
  document.addEventListener('paste', (event) => {
    const files = [...(event.clipboardData?.files ?? [])];
    if (files.length === 0) return;
    event.preventDefault();
    void add(files);
  });

  if (sortable) {
    makeSortable(list, {
      handle: '.file-lead',
      touch: true,
      onSort: () => {
        items = [...list.children].map((row) => rows.get(row as HTMLElement)!);
        changed();
      },
    });
  }

  root.dataset.ready = 'true';
  return { root, form, showError, clearResult };
}
