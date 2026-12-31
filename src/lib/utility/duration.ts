const two = (value: number) => String(value).padStart(2, '0');

/** 1:02:03 or 02:03, with hundredths when asked. */
export function clock(milliseconds: number, hundredths = false): string {
  const parts = Math.floor(Math.max(0, milliseconds) / 10);
  const seconds = Math.floor(parts / 100);
  const hours = Math.floor(seconds / 3600);
  const text = `${hours > 0 ? `${hours}:` : ''}${two(Math.floor(seconds / 60) % 60)}:${two(seconds % 60)}`;
  return hundredths ? `${text}.${two(parts % 100)}` : text;
}
