/** A document as the text editor describes it (ProseMirror JSON). */
export interface DocNode {
  type?: string;
  text?: string;
  attrs?: Record<string, any>;
  marks?: { type: string; attrs?: Record<string, any> }[];
  content?: DocNode[];
}

const inline = (node: DocNode): string => node.text ?? (node.type === 'hardBreak' ? '\n' : (node.content ?? []).map(inline).join(''));

/** Plain text that still shows lists, quotes and lines. */
export function toPlainText(document: DocNode): string {
  const block = (node: DocNode): string => {
    const children = node.content ?? [];
    switch (node.type) {
      case 'bulletList':
        return children.map((item) => listItem(item, '• ')).join('\n');
      case 'orderedList':
        return children.map((item, index) => listItem(item, `${(node.attrs?.start ?? 1) + index}. `)).join('\n');
      case 'blockquote':
        return blocks(children).replace(/^/gm, '> ');
      case 'horizontalRule':
        return '----------';
      default:
        return inline(node);
    }
  };
  const blocks = (nodes: DocNode[]) => nodes.map(block).join('\n\n');
  const listItem = (item: DocNode, sign: string) =>
    (item.content ?? [])
      .map(block)
      .join('\n')
      .split('\n')
      .map((line, index) => (index === 0 ? sign : ' '.repeat(sign.length)) + line)
      .join('\n');
  // The editor always keeps an empty line after a list.
  return blocks(document.content ?? []).trimEnd();
}

const escapeHtml = (text: string) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

/** A complete web page around ready HTML. */
export function htmlPage(title: string, body: string): string {
  return `<!doctype html>
<html>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)}</title>
<style>
body { max-width: 45rem; margin: 2rem auto; padding: 0 1rem; font: 1.05rem/1.6 system-ui, sans-serif; color: #1a1a1a; }
img { max-width: 100%; }
table { border-collapse: collapse; }
th, td { padding: 0.35rem 0.7rem; border: 1px solid #bbb; text-align: left; vertical-align: top; }
blockquote { margin-left: 0; padding-left: 1rem; border-left: 3px solid #bbb; }
pre { padding: 0.8rem; background: #f3f3f3; white-space: pre-wrap; }
</style>
</head>
<body>
${body}
</body>
</html>
`;
}
