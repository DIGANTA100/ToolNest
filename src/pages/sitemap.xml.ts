import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { activeCategories, toolPath, tools } from '@/data/tools';

const fixedPages = Object.keys(import.meta.glob('./*.astro'))
  .map((file) => file.replace('./', '').replace('.astro', ''))
  .filter((name) => name !== '404' && name !== 'index')
  .map((name) => `/${name}/`);

export const GET: APIRoute = async ({ site }) => {
  const guides = await getCollection('guides');
  const paths = [
    '/',
    ...activeCategories.map((category) => `/${category.id}/`),
    ...tools.map(toolPath),
    ...(guides.length > 0 ? ['/guides/', ...guides.map((guide) => `/guides/${guide.id}/`)] : []),
    ...fixedPages,
  ];
  const urls = paths.map((path) => `  <url><loc>${new URL(path, site).href}</loc></url>`).join('\n');
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`,
    { headers: { 'Content-Type': 'application/xml' } },
  );
};
