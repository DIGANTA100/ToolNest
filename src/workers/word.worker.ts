import mammoth from 'mammoth/mammoth.browser.min.js';
import { UserError } from '@/lib/errors';
import { serve } from './protocol';

serve({
  async read({ file }: { file: Blob }) {
    const buffer = await file.arrayBuffer();
    const [first, second] = new Uint8Array(buffer);
    if (first === 0xd0 && second === 0xcf) {
      throw new UserError('This is an old Word file (.doc), or it is locked with a password. Open it in Word, save it as .docx without a password, and try again.');
    }
    let skipped = 0;
    const convertImage = mammoth.images.imgElement(async (picture): Promise<Record<string, string>> => {
      // Browsers can't show the old drawing formats of Windows.
      if (!/^image\/(png|jpe?g|gif|webp|bmp|svg\+xml)$/i.test(picture.contentType)) {
        skipped += 1;
        return { src: '', alt: 'not shown' };
      }
      return { src: `data:${picture.contentType};base64,${await picture.readAsBase64String()}` };
    });
    const styleMap = ['u => u', "p[style-name='Title'] => h1:fresh"];
    try {
      const { value } = await mammoth.convertToHtml({ arrayBuffer: buffer }, { styleMap, convertImage });
      return { html: value, skipped };
    } catch {
      throw new UserError('This Word file can’t be opened. It may be damaged. Open it in Word, save it again as .docx, and try again.');
    }
  },
});
