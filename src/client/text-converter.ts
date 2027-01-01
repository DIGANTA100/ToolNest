import { decodeText } from '@/lib/data/csv';
import { baseName } from '@/lib/format';
import { copyText, downloadBlob, find } from './dom';
import { statusBox, wireFileButton, type Tone } from './status';

export interface Converted {
  text: string;
  message: string;
  tone?: Tone;
}

interface Config {
  run: (text: string, options: FormData) => Promise<Converted>;
  /** Extension and type of the result. */
  extension: string;
  type: string;
  /** Put in front of the downloaded file only. */
  prefix?: string;
}

const MAX_FILE = 50 * 1024 * 1024;
const PREVIEW = 100_000;
/** Longer texts would make typing in the field slow, so they are kept aside. */
const MAX_FIELD = 1_000_000;

/** Connects the markup of TextConverter.astro to the logic of a tool. */
export function createTextConverter(form: HTMLFormElement, { run, extension, type, prefix = '' }: Config): void {
  const input = find<HTMLTextAreaElement>('[data-input]', form);
  const panel = find('[data-output]', form);
  const button = find<HTMLButtonElement>('button[type="submit"]', form);
  const status = statusBox(find('[data-status]', form));
  let name = 'converted';
  let whole: string | null = null;
  let result = '';
  let turn = 0;

  function clearResult() {
    turn += 1;
    panel.hidden = true;
    status.clear();
  }

  async function convert() {
    clearResult();
    const mine = turn;
    button.disabled = true;
    status.say('info', 'Working…');
    try {
      const { text, message, tone = 'good' } = await run(whole ?? input.value, new FormData(form));
      if (mine !== turn) return;
      result = text;
      find('[data-text]', form).textContent = text.slice(0, PREVIEW);
      find('[data-cut]', form).hidden = text.length <= PREVIEW;
      panel.hidden = false;
      status.say(tone, message);
    } catch (error) {
      if (mine === turn) status.fail(error);
    } finally {
      button.disabled = false;
    }
  }

  async function open(file: File) {
    try {
      const text = decodeText(new Uint8Array(await file.arrayBuffer())).replace(/^﻿/, '');
      name = baseName(file.name);
      whole = text.length > MAX_FIELD ? text : null;
      input.value = whole ? `${text.slice(0, 5000)}\n…` : text;
      input.readOnly = whole !== null;
      await convert();
    } catch (error) {
      status.fail(error);
    }
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    void convert();
  });
  input.addEventListener('input', clearResult);
  form.addEventListener('change', (event) => {
    // A new choice changes a result that is already on the page.
    if (!panel.hidden && (event.target as HTMLElement).matches('select, input:not([type="file"])')) void convert();
  });
  wireFileButton(find('[data-open]', form), find<HTMLInputElement>('[data-file]', form), (file) => void open(file), {
    maxBytes: MAX_FILE,
    onTooLarge: (message) => status.say('error', message),
    target: form,
  });
  find('[data-clear]', form).addEventListener('click', () => {
    input.value = '';
    input.readOnly = false;
    whole = null;
    name = 'converted';
    clearResult();
    input.focus();
  });
  find('[data-copy-all]', form).addEventListener('click', () => void copyText(result));
  find('[data-save]', form).addEventListener('click', () => downloadBlob(new Blob([prefix, result], { type }), `${name}.${extension}`));
}
