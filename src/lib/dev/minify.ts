import { UserError } from '@/lib/errors';

export type CodeKind = 'js' | 'css';

export interface MinifyOptions {
  kind: CodeKind;
  /** Shorten the names of local variables in JavaScript. */
  mangle: boolean;
}

/** Each library is downloaded only when its language is used. */
export async function minifyCode(code: string, { kind, mangle }: MinifyOptions): Promise<string> {
  if (kind === 'css') {
    const { minify, syntax } = await import('csso');
    // The parser skips what it can't read, so mistakes have to be collected.
    let problem: { message: string; line?: number; column?: number } | null = null;
    syntax.parse(code, { positions: true, onParseError: (error: any) => (problem ??= error) } as any);
    if (problem) {
      const { message, line, column } = problem as { message: string; line?: number; column?: number };
      throw new UserError(`Line ${line ?? '?'}, column ${column ?? '?'}: ${message}`);
    }
    return minify(code, { comments: 'exclamation' }).css;
  }
  const { minify } = await import('terser');
  try {
    const module = /^\s*(import|export)\b/m.test(code);
    const result = await minify(code, { mangle, module, compress: true, format: { comments: 'some' } });
    return result.code ?? '';
  } catch (error) {
    const { message, line, col } = error as { message: string; line?: number; col?: number };
    throw new UserError(line === undefined ? message : `Line ${line}, column ${(col ?? 0) + 1}: ${message}`);
  }
}
