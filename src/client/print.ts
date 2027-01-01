import { el } from './dom';

/** Prints only this content. In the print window it can also be saved as a PDF. */
export function printContent(content: Node, title: string): void {
  // Left over when a browser didn't say that the last printing has ended.
  document.querySelector('.print-sheet')?.remove();
  const sheet = el('div', { class: 'print-sheet prose' });
  sheet.append(content);
  document.body.append(sheet);
  document.documentElement.classList.add('is-printing');
  // Browsers suggest the title as the name of the PDF.
  const before = document.title;
  document.title = title;
  window.addEventListener(
    'afterprint',
    () => {
      sheet.remove();
      document.documentElement.classList.remove('is-printing');
      document.title = before;
    },
    { once: true },
  );
  window.print();
}
