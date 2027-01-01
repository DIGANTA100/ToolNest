export type CategoryId =
  | 'pdf'
  | 'image'
  | 'document'
  | 'data'
  | 'calculator'
  | 'developer'
  | 'utility'
  | 'media';

export interface Category {
  id: CategoryId;
  name: string;
  /** Short label for the navigation bar. */
  short: string;
  title: string;
  description: string;
}

export const categories: Category[] = [
  {
    id: 'pdf',
    name: 'PDF tools',
    short: 'PDF',
    title: 'Free PDF tools that work in your browser',
    description:
      'Merge, split, compress, sign, fill in, lock and convert PDF files. Nothing is uploaded: the work happens on your own device.',
  },
  {
    id: 'image',
    name: 'Image tools',
    short: 'Image',
    title: 'Free image tools for photos and graphics',
    description:
      'Convert, compress, crop and clean up pictures, make ID photos and hide private details, without sending anything to a server.',
  },
  {
    id: 'document',
    name: 'Text tools',
    short: 'Text',
    title: 'Free text tools for writing and editing',
    description:
      'Count words, change letter case, clean up lists and compare two versions of a text. Works with English, Bangla and other languages.',
  },
  {
    id: 'data',
    name: 'Data tools',
    short: 'Data',
    title: 'Free spreadsheet and data tools',
    description: 'Convert and view spreadsheet and data files on your own device, without uploading them.',
  },
  {
    id: 'calculator',
    name: 'Calculators',
    short: 'Calculators',
    title: 'Free online calculators with formulas',
    description:
      'Work out loans, grades, ages, dates, percentages, taxes and unit conversions. Most pages also show the formula behind the answer.',
  },
  {
    id: 'developer',
    name: 'Developer tools',
    short: 'Developer',
    title: 'Free developer tools for code, data and security',
    description:
      'Format JSON, test patterns, make hashes, UUIDs and passwords, and convert encodings, times and colours. Whatever you type stays in the page.',
  },
  {
    id: 'utility',
    name: 'Everyday utilities',
    short: 'Utility',
    title: 'Free everyday utilities',
    description:
      'Small helpers for daily jobs: make and scan QR codes and barcodes, time things, compare time zones, pick at random and test your typing.',
  },
  {
    id: 'media',
    name: 'Audio and video tools',
    short: 'Media',
    title: 'Free audio and video tools',
    description: 'Trim and convert audio and video files on your own device, without uploading them.',
  },
];
