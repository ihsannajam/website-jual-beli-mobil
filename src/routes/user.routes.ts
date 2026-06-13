import { Router, Response } from 'express';
import { z } from 'zod';
import { RoleName } from '@prisma/client';
import { prisma } from '@/config/prisma';
import { authenticate } from '@/middlewares/auth.middleware';
import { authorize } from '@/middlewares/rbac.middleware';
import { validate } from '@/middlewares/validate.middleware';
import { asyncHandler } from '@/utils/asyncHandler';
import { sendSuccess } from '@/utils/apiResponse';
import { buildMeta, getPagination } from '@/utils/pagination';
import { writeAudit } from '@/services/audit.service';
import { AuthRequest } from '@/types';
import { ApiError } from '@/utils/ApiError';

const router = Router();
router.use(authenticate, authorize(RoleName.ADMIN, RoleName.SUPER_ADMIN));

// List users (admin) with search + pagination
router.get(
  '/',
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const { page, limit, skip } = getPagination(req.query);
    const search = req.query.search as string | undefined;
    const where = {
      deletedAt: null,
      ...(search
        ? {
            OR: [
              { fullName: { contains: search, mode: 'insensitive' as const } },
              { email: { contains: search, mode: 'insensitive' as const } },
            ],
          }
        : {}),
    };
    const [data, total] = await Promise.all([
      prisma.user.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        select: { id: true, fullName: true, email: true, phone: true, isActive: true, createdAt: true, role: { select: { name: true } } },
      }),
      prisma.user.count({ where }),
    ]);
    sendSuccess(res, data, { meta: buildMeta(page, limit, total) });
  }),
);

// Change a user's role (super admin sensitive — guarded by RBAC + audit)
router.patch(
  '/:id/role',
  validate({ body: z.object({ role: z.nativeEnum(RoleName) }) }),
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const role = await prisma.role.findUnique({ where: { name: req.body.role } });
    if (!role) throw ApiError.badRequest('Unknown role');
    const user = await prisma.user.update({
      where: { id: req.params.id },
      data: { roleId: role.id },
      select: { id: true, email: true, role: { select: { name: true } } },
    });
    await writeAudit({ userId: req.user?.id, action: 'UPDATE_ROLE', entity: 'User', entityId: user.id, after: user as never });
    sendSuccess(res, user, { message: 'Role updated' });
  }),
);

// Activate / deactivate
router.patch(
  '/:id/status',
  validate({ body: z.object({ isActive: z.boolean() }) }),
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const user = await prisma.user.update({
      where: { id: req.params.id },
      data: { isActive: req.body.isActive },
      select: { id: true, isActive: true },
    });
    sendSuccess(res, user, { message: 'Status updated' });
  }),
);

// Soft delete
router.delete(
  '/:id',
  asyncHandler(async (req: AuthRequest, res: Response) => {
    await prisma.user.update({ where: { id: req.params.id }, data: { deletedAt: new Date(), isActive: false } });
    await writeAudit({ userId: req.user?.id, action: 'DELETE', entity: 'User', entityId: req.params.id });
    sendSuccess(res, null, { message: 'User deleted' });
  }),
);

export default router;
