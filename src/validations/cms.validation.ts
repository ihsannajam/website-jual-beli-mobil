import { z } from 'zod';

export const bannerCreateSchema = z.object({
  title: z.string().min(1),
  imageUrl: z.string().url(),
  linkUrl: z.string().url().optional(),
  position: z.number().int().optional(),
  isActive: z.boolean().optional(),
});
export const bannerUpdateSchema = bannerCreateSchema.partial();

export const faqCreateSchema = z.object({
  question: z.string().min(1),
  answer: z.string().min(1),
  category: z.string().optional(),
  position: z.number().int().optional(),
  isActive: z.boolean().optional(),
});
export const faqUpdateSchema = faqCreateSchema.partial();

export const blogCreateSchema = z.object({
  slug: z.string().min(1),
  title: z.string().min(1),
  excerpt: z.string().optional(),
  content: z.string().min(1),
  coverUrl: z.string().url().optional(),
  isPublished: z.boolean().optional(),
});
export const blogUpdateSchema = blogCreateSchema.partial();
