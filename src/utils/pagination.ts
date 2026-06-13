import { PaginationMeta } from '@/types';

export interface PaginationParams {
  page: number;
  limit: number;
  skip: number;
}

export function getPagination(query: Record<string, unknown>, maxLimit = 100): PaginationParams {
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(maxLimit, Math.max(1, Number(query.limit) || 12));
  return { page, limit, skip: (page - 1) * limit };
}

export function buildMeta(page: number, limit: number, total: number): PaginationMeta {
  return { page, limit, total, totalPages: Math.ceil(total / limit) || 1 };
}

/** Parse `sort=field:asc` / `field:desc` into a Prisma orderBy object. */
export function parseSort(
  sort: unknown,
  allowed: string[],
  fallback: Record<string, 'asc' | 'desc'> = { createdAt: 'desc' },
): Record<string, 'asc' | 'desc'> {
  if (typeof sort !== 'string') return fallback;
  const [field, dir] = sort.split(':');
  if (!allowed.includes(field)) return fallback;
  return { [field]: dir === 'asc' ? 'asc' : 'desc' };
}

export function slugify(input: string): string {
  return (
    input
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') +
    '-' +
    Math.random().toString(36).slice(2, 8)
  );
}
