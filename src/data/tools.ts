import { categories, type Category, type CategoryId } from './categories';

export interface Tool {
  /** Also the file name of the component and the content file. */
  id: string;
  name: string;
  category: CategoryId;
  slug: string;
  description: string;
  keywords: string[];
  /** Lucide icon name in PascalCase. */
  icon: string;
  /** Only "live" tools appear anywhere on the site. */
  status: 'live' | 'draft';
  popular?: boolean;
  related?: string[];
}

/**
 * The single source of truth for every tool. Menus, search, category pages,
 * related links and the sitemap are generated from this list.
 *
 * To add a tool: add an entry here, a component in src/tools/<id>.astro and a
 * content file in src/content/tools/en/<id>.md.
 */
const registry: Tool[] = [
  {
    id: 'merge-pdf',
    name: 'Merge PDF',
    category: 'pdf',
    slug: 'merge-pdf',
    description: 'Join several PDF files into one, in the order you choose.',
    keywords: ['combine', 'join', 'append', 'put together', 'pdf merger'],
    icon: 'Combine',
    status: 'live',
    popular: true,
    related: ['split-pdf', 'organize-pdf', 'images-to-pdf', 'compress-pdf'],
  },
  {
    id: 'split-pdf',
    name: 'Split PDF',
    category: 'pdf',
    slug: 'split-pdf',
    description: 'Take out the pages you need, or cut a PDF into smaller files.',
    keywords: ['extract pages', 'separate', 'cut', 'divide', 'remove pages', 'range'],
    icon: 'Scissors',
    status: 'live',
    related: ['organize-pdf', 'merge-pdf', 'pdf-to-images', 'compress-pdf'],
  },
  {
    id: 'compress-pdf',
    name: 'Compress PDF',
    category: 'pdf',
    slug: 'compress-pdf',
    description: 'Shrink a PDF so it fits an email or an upload limit.',
    keywords: ['reduce size', 'smaller', 'shrink', 'mb', 'kb', 'optimise', 'optimize'],
    icon: 'Minimize2',
    status: 'live',
    popular: true,
    related: ['split-pdf', 'compress-image', 'merge-pdf', 'pdf-to-images'],
  },
  {
    id: 'organize-pdf',
    name: 'Organize PDF pages',
    category: 'pdf',
    slug: 'organize-pdf',
    description: 'See every page, then move, copy, turn or delete them.',
    keywords: ['reorder', 'rearrange', 'delete pages', 'remove pages', 'duplicate', 'move', 'sort', 'organise'],
    icon: 'LayoutGrid',
    status: 'live',
    related: ['rotate-pdf', 'split-pdf', 'merge-pdf', 'compress-pdf'],
  },
  {
    id: 'rotate-pdf',
    name: 'Rotate PDF',
    category: 'pdf',
    slug: 'rotate-pdf',
    description: 'Fix sideways or upside-down pages and save the change.',
    keywords: ['turn', 'sideways', 'upside down', 'landscape', 'portrait', 'orientation'],
    icon: 'RotateCw',
    status: 'live',
    related: ['organize-pdf', 'split-pdf', 'merge-pdf', 'compress-pdf'],
  },
  {
    id: 'images-to-pdf',
    name: 'Images to PDF',
    category: 'pdf',
    slug: 'images-to-pdf',
    description: 'Put JPG, PNG and WebP pictures into one PDF.',
    keywords: ['jpg to pdf', 'jpeg to pdf', 'png to pdf', 'photo to pdf', 'picture', 'scan', 'convert'],
    icon: 'FileImage',
    status: 'live',
    popular: true,
    related: ['pdf-to-images', 'compress-pdf', 'merge-pdf', 'compress-image'],
  },
  {
    id: 'pdf-to-images',
    name: 'PDF to JPG or PNG',
    category: 'pdf',
    slug: 'pdf-to-images',
    description: 'Save each page of a PDF as a picture.',
    keywords: ['pdf to jpg', 'pdf to jpeg', 'pdf to png', 'pdf to image', 'convert', 'picture', 'photo'],
    icon: 'Images',
    status: 'live',
    related: ['images-to-pdf', 'split-pdf', 'compress-image', 'compress-pdf'],
  },
  {
    id: 'compress-image',
    name: 'Compress Image',
    category: 'image',
    slug: 'compress-image',
    description: 'Make photos smaller, by quality or down to a target size in KB.',
    keywords: ['reduce size', 'photo', 'jpg', 'jpeg', 'png', 'webp', 'kb', 'shrink', 'optimise', 'optimize'],
    icon: 'ImageDown',
    status: 'live',
    popular: true,
    related: ['resize-image', 'convert-image', 'crop-image', 'heic-to-jpg'],
  },
  {
    id: 'word-counter',
    name: 'Word Counter',
    category: 'document',
    slug: 'word-counter',
    description: 'Count words, characters, sentences and reading time as you type.',
    keywords: ['character count', 'letter count', 'essay', 'bangla', 'bengali', 'reading time', 'words'],
    icon: 'LetterText',
    status: 'live',
    popular: true,
    related: ['case-converter', 'text-compare'],
  },
];

export const tools = registry.filter((tool) => tool.status === 'live');

export const toolPath = (tool: Tool) => `/${tool.category}/${tool.slug}/`;

export const toolsIn = (id: CategoryId) => tools.filter((tool) => tool.category === id);

export const activeCategories: Category[] = categories.filter(
  (category) => toolsIn(category.id).length > 0,
);

export const getTool = (id: string) => tools.find((tool) => tool.id === id);

export function relatedTools(tool: Tool, limit = 4): Tool[] {
  const chosen = (tool.related ?? []).map(getTool).filter((item) => item !== undefined);
  const siblings = toolsIn(tool.category).filter(
    (item) => item.id !== tool.id && !chosen.includes(item),
  );
  return [...chosen, ...siblings].slice(0, limit);
}
