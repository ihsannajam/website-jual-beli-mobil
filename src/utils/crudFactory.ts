import { Request, Response, Router } from 'express';
import { RoleName } from '@prisma/client';
import { prisma } from '@/config/prisma';
import { authenticate } from '@/middlewares/auth.middleware';
import { authorize } from '@/middlewares/rbac.middleware';
import { validate } from '@/middlewares/validate.middleware';
import { asyncHandler } from '@/utils/asyncHandler';
import { sendCreated, sendSuccess } from '@/utils/apiResponse';
import { buildMeta, getPagination } from '@/utils/pagination';
import { ApiError } from '@/utils/ApiError';
import { ZodSchema } from 'zod';

type Delegate = {
  findMany: (args: unknown) => Promise<unknown[]>;
  count: (args: unknown) => Promise<number>;
  findFirst: (args: unknown) => Promise<unknown>;
  create: (args: unknown) => Promise<unknown>;
  update: (args: unknown) => Promise<unknown>;
};

interface CrudOptions {
  model: keyof typeof prisma;
  createSchema: ZodSchema;
  updateSchema: ZodSchema;
  /** Whether reads are public (true) or require auth (false). */
  publicRead?: boolean;
  /** Roles allowed to write. Defaults to ADMIN + SUPER_ADMIN. */
  writeRoles?: RoleName[];
  /** Default orderBy. */
  orderBy?: Record<string, 'asc' | 'desc'>;
}

/**
 * Builds a soft-delete-aware CRUD router for a Prisma model.
 * Use for straightforward admin/CMS resources (banners, faqs, blogs).
 */
export function crudRouter(opts: CrudOptions): Router {
  const router = Router();
  const delegate = prisma[opts.model] as unknown as Delegate;
  const writeRoles = opts.writeRoles ?? [RoleName.ADMIN, RoleName.SUPER_ADMIN];
  const orderBy = opts.orderBy ?? { createdAt: 'desc' };
  const guard = [authenticate, authorize(...writeRoles)];

  const list = asyncHandler(async (req: Request, res: Response) => {
    const { page, limit, skip } = getPagination(req.query);
    const where = { deletedAt: null };
    const [data, total] = await Promise.all([
      delegate.findMany({ where, skip, take: limit, orderBy }),
      delegate.count({ where }),
    ]);
    sendSuccess(res, data, { meta: buildMeta(page, limit, total) });
  });

  const getOne = asyncHandler(async (req: Request, res: Response) => {
    const item = await delegate.findFirst({ where: { id: req.params.id, deletedAt: null } });
    if (!item) throw ApiError.notFound();
    sendSuccess(res, item);
  });

  const create = asyncHandler(async (req: Request, res: Response) => {
    const item = await delegate.create({ data: req.body });
    sendCreated(res, item);
  });

  const update = asyncHandler(async (req: Request, res: Response) => {
    const item = await delegate.update({ where: { id: req.params.id }, data: req.body });
    sendSuccess(res, item, { message: 'Updated' });
  });

  const remove = asyncHandler(async (req: Request, res: Response) => {
    await delegate.update({ where: { id: req.params.id }, data: { deletedAt: new Date() } });
    sendSuccess(res, null, { message: 'Deleted' });
  });

  if (opts.publicRead) {
    router.get('/', list);
    router.get('/:id', getOne);
  } else {
    router.get('/', ...guard, list);
    router.get('/:id', ...guard, getOne);
  }
  router.post('/', ...guard, validate({ body: opts.createSchema }), create);
  router.patch('/:id', ...guard, validate({ body: opts.updateSchema }), update);
  router.delete('/:id', ...guard, remove);

  return router;
}
