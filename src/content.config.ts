import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

/** Written help for each tool. The file path is <language>/<tool id>.md. */
const tools = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/tools' }),
  schema: z.object({
    title: z.string().max(65),
    metaDescription: z.string().min(70).max(165),
    steps: z.array(z.string()).min(3).max(5),
    features: z.array(z.string()).min(2),
    limits: z.array(z.string()).min(1),
    faq: z.array(z.object({ q: z.string(), a: z.string() })).min(2),
  }),
});

const guides = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/guides' }),
  schema: z.object({
    title: z.string().max(65),
    metaDescription: z.string().min(70).max(165),
    published: z.coerce.date(),
    tools: z.array(z.string()),
  }),
});

export const collections = { tools, guides };
