export interface FoundCode {
  format: string;
  text: string;
}

export interface CodeDetails {
  kind: string;
  /** Set only for web links, which are the only ones offered to open. */
  link: { href: string; host: string } | null;
  facts: [string, string][];
}

/** Fields of a WIFI: code. A backslash protects ; : , " and itself. */
function wifiFacts(text: string): [string, string][] {
  const values = new Map<string, string>();
  for (const [, key, value] of text.slice(5).matchAll(/([TSPH]):((?:\\.|[^\\;])*);/g)) values.set(key, value.replace(/\\(.)/g, '$1'));
  const facts: [string, string][] = [['Network', values.get('S') ?? '']];
  if (values.get('P')) facts.push(['Password', values.get('P')!]);
  return facts;
}

export function describeCode(text: string): CodeDetails {
  if (/^https?:\/\//i.test(text)) {
    try {
      const url = new URL(text);
      return { kind: 'web link', link: { href: url.href, host: url.hostname }, facts: [] };
    } catch {
      return { kind: 'text', link: null, facts: [] };
    }
  }
  if (/^WIFI:/i.test(text)) return { kind: 'Wi-Fi network', link: null, facts: wifiFacts(text) };
  if (/^BEGIN:VCARD/i.test(text)) return { kind: 'contact', link: null, facts: [] };
  if (/^(tel|mailto|sms|smsto|geo):/i.test(text)) return { kind: text.split(':')[0].toLowerCase(), link: null, facts: [] };
  return { kind: /^\d+$/.test(text) ? 'number' : 'text', link: null, facts: [] };
}
