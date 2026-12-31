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
    id: 'convert-image',
    name: 'Convert Image',
    category: 'image',
    slug: 'convert-image',
    description: 'Change pictures between JPG, PNG and WebP.',
    keywords: ['png to jpg', 'jpg to png', 'webp to jpg', 'webp to png', 'jpg to webp', 'avif', 'gif', 'bmp', 'format', 'change'],
    icon: 'RefreshCw',
    status: 'live',
    related: ['heic-to-jpg', 'compress-image', 'resize-image', 'images-to-pdf'],
  },
  {
    id: 'resize-image',
    name: 'Resize Image',
    category: 'image',
    slug: 'resize-image',
    description: 'Change the width and height in pixels or percent.',
    keywords: ['dimensions', 'pixels', 'scale', 'width', 'height', 'bigger', 'smaller', 'photo', 'profile picture'],
    icon: 'Scaling',
    status: 'live',
    popular: true,
    related: ['crop-image', 'compress-image', 'convert-image', 'images-to-pdf'],
  },
  {
    id: 'crop-image',
    name: 'Crop Image',
    category: 'image',
    slug: 'crop-image',
    description: 'Cut out part of a picture, and turn or mirror it.',
    keywords: ['cut', 'trim', 'rotate', 'flip', 'mirror', 'square', 'photo', 'aspect ratio', 'passport'],
    icon: 'Crop',
    status: 'live',
    related: ['resize-image', 'compress-image', 'convert-image', 'images-to-pdf'],
  },
  {
    id: 'heic-to-jpg',
    name: 'HEIC to JPG',
    category: 'image',
    slug: 'heic-to-jpg',
    description: 'Open iPhone photos anywhere by turning them into JPG or PNG.',
    keywords: ['iphone', 'heif', 'apple', 'photo', 'convert', 'heic to png'],
    icon: 'Smartphone',
    status: 'live',
    popular: true,
    related: ['compress-image', 'convert-image', 'resize-image', 'images-to-pdf'],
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
  {
    id: 'case-converter',
    name: 'Case Converter',
    category: 'document',
    slug: 'case-converter',
    description: 'Switch text between capitals, small letters, titles and code styles.',
    keywords: ['uppercase', 'lowercase', 'capital letters', 'title case', 'sentence case', 'camelcase', 'snake case', 'caps'],
    icon: 'CaseSensitive',
    status: 'live',
    related: ['word-counter', 'text-compare'],
  },
  {
    id: 'text-compare',
    name: 'Compare Text',
    category: 'document',
    slug: 'text-compare',
    description: 'See what was added and removed between two versions.',
    keywords: ['diff', 'difference', 'changes', 'compare', 'versions', 'check'],
    icon: 'FileDiff',
    status: 'live',
    related: ['word-counter', 'case-converter', 'json-formatter'],
  },
  {
    id: 'age-calculator',
    name: 'Age Calculator',
    category: 'calculator',
    slug: 'age-calculator',
    description: 'Find an exact age in years, months and days, and the next birthday.',
    keywords: ['birthday', 'date of birth', 'how old', 'years'],
    icon: 'Cake',
    status: 'live',
    popular: true,
    related: ['date-difference', 'percentage-calculator', 'unit-converter'],
  },
  {
    id: 'date-difference',
    name: 'Date Difference',
    category: 'calculator',
    slug: 'date-difference',
    description: 'Count the days, weeks and working days between two dates.',
    keywords: ['days between', 'duration', 'working days', 'business days', 'calendar', 'weeks'],
    icon: 'CalendarRange',
    status: 'live',
    related: ['age-calculator', 'unit-converter', 'percentage-calculator'],
  },
  {
    id: 'percentage-calculator',
    name: 'Percentage Calculator',
    category: 'calculator',
    slug: 'percentage-calculator',
    description: 'Work out percentages, increases, discounts and shares.',
    keywords: ['percent', 'increase', 'decrease', 'discount', 'marks', 'change', 'vat'],
    icon: 'Percent',
    status: 'live',
    popular: true,
    related: ['unit-converter', 'age-calculator', 'date-difference'],
  },
  {
    id: 'unit-converter',
    name: 'Unit Converter',
    category: 'calculator',
    slug: 'unit-converter',
    description: 'Convert length, weight, temperature, land area and more.',
    keywords: ['metric', 'imperial', 'feet', 'inches', 'cm', 'kg', 'pounds', 'celsius', 'fahrenheit', 'katha', 'bigha', 'acre', 'miles', 'km'],
    icon: 'Ruler',
    status: 'live',
    related: ['percentage-calculator', 'date-difference', 'age-calculator'],
  },
  {
    id: 'json-formatter',
    name: 'JSON Formatter',
    category: 'developer',
    slug: 'json-formatter',
    description: 'Tidy JSON and find the exact place of a mistake.',
    keywords: ['validate', 'validator', 'beautify', 'pretty print', 'minify', 'lint', 'check', 'parse'],
    icon: 'Braces',
    status: 'live',
    related: ['text-compare', 'password-generator', 'case-converter'],
  },
  {
    id: 'password-generator',
    name: 'Password Generator',
    category: 'developer',
    slug: 'password-generator',
    description: 'Make strong random passwords that never leave your device.',
    keywords: ['random', 'secure', 'strong', 'security'],
    icon: 'KeyRound',
    status: 'live',
    related: ['qr-code-generator', 'json-formatter'],
  },
  {
    id: 'qr-code-generator',
    name: 'QR Code Generator',
    category: 'utility',
    slug: 'qr-code-generator',
    description: 'Make a QR code for a link, text, contact or Wi-Fi network.',
    keywords: ['barcode', 'wifi', 'link', 'url', 'vcard', 'contact', 'scan', 'menu'],
    icon: 'QrCode',
    status: 'live',
    popular: true,
    related: ['password-generator', 'images-to-pdf', 'unit-converter'],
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
