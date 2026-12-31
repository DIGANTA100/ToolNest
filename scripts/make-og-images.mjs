// Draws the 1200 × 630 pictures that appear when a page is shared.
// Run "npm run build" first, then "npm run og". The results are committed,
// so the normal build doesn't need a browser.
import { mkdir, readFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';
import sharp from 'sharp';

const font = async (weight) =>
  (await readFile(`node_modules/@fontsource/hind-siliguri/files/hind-siliguri-latin-${weight}-normal.woff2`)).toString('base64');
const logo = await readFile('public/favicon.svg', 'utf8');
const home = await readFile('dist/index.html', 'utf8');

const tools = new Map();
const item = /data-tool-id="([^"]+)"[\s\S]*?--tone: var\((--cat-[a-z]+)\)[\s\S]*?(<svg[\s\S]*?<\/svg>)[\s\S]*?class="tool-name"[^>]*>([^<]+)<[\s\S]*?class="tool-desc"[^>]*>([^<]+)</g;
for (const [, id, tone, icon, name, description] of home.matchAll(item)) tools.set(id, { tone, icon, name, description });
if (tools.size === 0) throw new Error('No tools found in dist/index.html. Run "npm run build" first.');

const tokens = await readFile('src/styles/tokens.css', 'utf8');
const colour = (name) => new RegExp(`${name}: (#[0-9a-f]{6})`).exec(tokens)[1];

const styles = `
  @font-face { font-family: Hind; font-weight: 400; src: url(data:font/woff2;base64,${await font(400)}); }
  @font-face { font-family: Hind; font-weight: 600; src: url(data:font/woff2;base64,${await font(600)}); }
  * { box-sizing: border-box; margin: 0; }
  body { width: 1200px; height: 630px; padding: 76px 84px; display: flex; flex-direction: column; justify-content: space-between;
    background: ${colour('--accent-soft')}; color: ${colour('--ink')}; font-family: Hind; }
  .brand { display: flex; align-items: center; gap: 18px; font-size: 42px; font-weight: 600; }
  .brand svg { width: 66px; height: 66px; }
  .main { display: flex; align-items: center; gap: 52px; }
  .icon { flex: none; display: grid; place-items: center; width: 190px; height: 218px; border-radius: 50% / 58% 58% 42% 42%; background: #fff; }
  .icon svg { width: 96px; height: 96px; }
  h1 { font-size: 88px; line-height: 1.05; letter-spacing: -0.015em; }
  p { margin-top: 18px; font-size: 38px; line-height: 1.35; }
  .foot { font-size: 30px; }`;

const page = ({ icon, tone, name, description }) => `<!doctype html><style>${styles}</style>
  <div class="brand">${logo}ToolNest</div>
  <div class="main">${icon ? `<div class="icon" style="color:${colour(tone)}">${icon}</div>` : ''}<div><h1>${name}</h1><p>${description}</p></div></div>
  <div class="foot">Free. No sign-up. Your files stay on your device.</div>`;

const only = process.argv.slice(2);
const all = [
  ['default', { name: 'Free online tools', description: 'For PDFs, photos, text and everyday sums.' }],
  ...tools,
].filter(([id]) => only.length === 0 || only.includes(id));

await mkdir('public/og', { recursive: true });
const browser = await chromium.launch();
const view = await browser.newPage({ viewport: { width: 1200, height: 630 } });
for (const [id, details] of all) {
  await view.setContent(page(details));
  await view.evaluate(() => document.fonts.ready);
  await sharp(await view.screenshot()).png({ palette: true, quality: 85, effort: 10 }).toFile(`public/og/${id}.png`);
}
await browser.close();
console.log(`Made ${all.length} pictures`);
