import { minifyCode } from '@/lib/dev/minify';
import { serve } from './protocol';

serve({ minify: ({ code, options }) => minifyCode(code, options) });
