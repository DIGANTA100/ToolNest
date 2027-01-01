const OFF = 'off';

/**
 * Keeps one draft in this browser, so that a closed tab doesn't lose the text.
 * The visitor can switch it off, which also deletes the draft.
 */
export function createDraft<T>(name: string) {
  const key = `toolnest:${name}`;
  let timer = 0;

  const read = () => {
    try {
      return localStorage.getItem(key);
    } catch {
      return OFF;
    }
  };
  const write = (text: string | null) => {
    if (text === null) localStorage.removeItem(key);
    else localStorage.setItem(key, text);
  };

  return {
    get enabled() {
      return read() !== OFF;
    },
    load(): T | null {
      try {
        const text = read();
        return text && text !== OFF ? (JSON.parse(text) as T) : null;
      } catch {
        return null;
      }
    },
    /** Saves after a short pause. `done` hears if it worked. Null deletes the draft. */
    save(value: () => T | null, done: (saved: boolean) => void): void {
      clearTimeout(timer);
      if (read() === OFF) return;
      timer = window.setTimeout(() => {
        try {
          const next = value();
          write(next === null ? null : JSON.stringify(next));
          done(true);
        } catch {
          // The storage is full or blocked.
          done(false);
        }
      }, 400);
    },
    setEnabled(on: boolean): void {
      clearTimeout(timer);
      try {
        write(on ? null : OFF);
      } catch {
        /* Nothing is stored in this browser anyway. */
      }
    },
  };
}
