import { runRegex } from '@/lib/dev/regex';

self.onmessage = ({ data }) => {
  try {
    self.postMessage({ result: runRegex(data.pattern, data.flags, data.text, data.replacement) });
  } catch (error) {
    self.postMessage({ error: error instanceof Error ? error.message : 'Unknown error' });
  }
};
// The page starts its clock now, so a slow download is not counted.
self.postMessage({ ready: true });
