import DOMPurify from 'dompurify';

/**
 * Makes HTML from a file safe: no scripts, no styles and no forms. It is done
 * in a separate document without a window, where nothing is ever loaded.
 */
function clean(html: string, keepWebPictures: boolean): HTMLElement {
  const safe = DOMPurify.sanitize(html, {
    FORBID_TAGS: ['style', 'form', 'button', 'select', 'textarea', 'audio', 'video', 'svg', 'math', 'dialog'],
    FORBID_ATTR: ['style', 'class', 'srcset', 'name', 'background', 'poster'],
    ALLOW_DATA_ATTR: false,
  });
  const { body } = new DOMParser().parseFromString(safe, 'text/html');
  for (const input of body.querySelectorAll('input')) {
    // Only the boxes of task lists are kept.
    if (input.type !== 'checkbox') input.remove();
    else input.disabled = true;
  }
  for (const image of body.querySelectorAll('img')) {
    const source = image.getAttribute('src') ?? '';
    if (/^data:image\/(png|jpe?g|gif|webp|bmp|svg\+xml|avif)[;,]/i.test(source) || (keepWebPictures && /^https?:/i.test(source))) continue;
    image.replaceWith(`[Picture${image.alt ? `: ${image.alt}` : ''}]`);
  }
  for (const link of body.querySelectorAll('a[href]')) {
    if (link.getAttribute('href')!.startsWith('#')) continue;
    link.setAttribute('target', '_blank');
    link.setAttribute('rel', 'noopener noreferrer nofollow');
  }
  return body;
}

/** Safe content for this page. Pictures from other websites are left out, so they can't tell them about the visitor. */
export function cleanHtml(html: string): DocumentFragment {
  const fragment = document.createDocumentFragment();
  fragment.append(...clean(html, false).childNodes);
  return fragment;
}

/** Safe HTML as text, for files. Pictures from the web may stay there. */
export const cleanHtmlText = (html: string, { keepWebPictures = false } = {}): string => clean(html, keepWebPictures).innerHTML.trim();
