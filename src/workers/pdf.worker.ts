import { countPages, mergePdfs } from '@/lib/pdf/merge';
import { serve } from './protocol';

serve({
  countPages: (payload) => countPages(payload.bytes),
  merge: (payload, progress) => mergePdfs(payload.files, progress),
});
