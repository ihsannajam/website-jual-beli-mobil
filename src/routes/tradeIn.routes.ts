import { Router, Response } from 'express';
import { z } from 'zod';
import { RoleName, TradeInStatus } from '@prisma/client';
import { prisma } from '@/config/prisma';
import { authenticate } from '@/middlewares/auth.middleware';
import { authorize } from '@/middlewares/rbac.middleware';
import { validate } from '@/middlewares/validate.middleware';
import { asyncHandler } from '@/utils/asyncHandler';
import { sendCreated, sendSuccess } from '@/utils/apiResponse';
import { buildMeta, getPagination } from '@/utils/pagination';
import { AuthRequest } from '@/types';

const router = Router();
router.use(authenticate);

const createSchema = z.object({
  currentBrand: z.string().min(1),
  currentModel: z.string().min(1),
  currentYear: z.number().int(),
  currentMileage: z.number().int(),
  desiredCarInfo: z.string().optional(),
});

router.post(
  '/',
  validate({ body: createSchema }),
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const request = await prisma.tradeInRequest.create({ data: { ...req.body, customerId: req.user!.id } });
    sendCreated(res, request, 'Trade-in request submitted');
  }),
);

router.get(
  '/',
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const { page, limit, skip } = getPagination(req.query);
    const isStaff = ['ADMIN', 'SUPER_ADMIN', 'SALES'].includes(req.user!.role);
    const where = { deletedAt: null, ...(isStaff ? {} : { customerId: req.user!.id }) };
    const [data, total] = await Promise.all([
      prisma.tradeInRequest.findMany({ where, skip, take: limit, orderBy: { createdAt: 'desc' } }),
      prisma.tradeInRequest.count({ where }),
    ]);
    sendSuccess(res, data, { meta: buildMeta(page, limit, total) });
  }),
);

router.patch(
  '/:id',
  authorize(RoleName.ADMIN, RoleName.SUPER_ADMIN, RoleName.SALES),
  validate({ body: z.object({ status: z.nativeEnum(TradeInStatus).optional(), estimatedValue: z.coerce.number().optional() }) }),
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const updated = await prisma.tradeInRequest.update({ where: { id: req.params.id }, data: req.body });
    sendSuccess(res, updated, { message: 'Updated' });
  }),
);

export default router;
