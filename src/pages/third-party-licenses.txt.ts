import { readdir, readFile } from 'node:fs/promises';
import type { APIRoute } from 'astro';
import { credits, type Credit } from '@/data/credits';

/** Licences whose packages don't include the text themselves. */
const fallback: Record<string, string> = {
  'LGPL-3.0':
    'Licensed under the GNU Lesser General Public License, version 3.\n' +
    'Full text: https://www.gnu.org/licenses/lgpl-3.0.txt\n' +
    'It adds to the GNU General Public License, version 3: https://www.gnu.org/licenses/gpl-3.0.txt',
  'Apache-2.0': 'Licensed under the Apache License, Version 2.0.\nFull text: https://www.apache.org/licenses/LICENSE-2.0',
  MIT: 'Licensed under the MIT License.\nFull text: https://opensource.org/license/mit',
};

async function licenseText({ name, package: source, licenseFile, license }: Credit): Promise<string> {
  if (licenseFile) return (await readFile(licenseFile, 'utf8')).trim();
  const folder = `node_modules/${source}`;
  const file = (await readdir(folder)).find((entry) => /licen[cs]e|copying/i.test(entry));
  if (file) return (await readFile(`${folder}/${file}`, 'utf8')).trim();
  const text = fallback[license];
  if (!text) throw new Error(`No licence text for ${name}`);
  return text;
}

export const GET: APIRoute = async () => {
  const line = '='.repeat(72);
  const parts = await Promise.all(
    credits.map(async (item) => {
      const version = item.package ? ` ${JSON.parse(await readFile(`node_modules/${item.package}/package.json`, 'utf8')).version}` : '';
      return `${line}\n${item.name}${version} (${item.license})\n${item.url}\n${line}\n\n${await licenseText(item)}\n`;
    }),
  );
  return new Response(parts.join('\n\n'), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
