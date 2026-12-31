/** Keeps the screen on while something is running, where the browser allows it. */
export function keepAwake() {
  let wanted = false;
  let lock: WakeLockSentinel | null = null;

  const request = async () => {
    if (!wanted || document.hidden || !('wakeLock' in navigator)) return;
    try {
      const next = await navigator.wakeLock.request('screen');
      if (wanted) lock = next;
      else void next.release();
    } catch {
      /* Low battery or no permission. Everything else still works. */
    }
  };
  // The browser drops the lock whenever the tab is hidden.
  document.addEventListener('visibilitychange', () => void request());

  return {
    on() {
      wanted = true;
      void request();
    },
    off() {
      wanted = false;
      void lock?.release();
      lock = null;
    },
  };
}
