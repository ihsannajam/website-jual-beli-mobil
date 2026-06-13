import { Router, Response } from 'express';
import { z } from 'zod';
import { RoleName, LeadStatus } from '@prisma/client';
import { prisma } from '@/config/prisma';
import { authenticate } from '@/middlewares/auth.middleware';
import { authorize } from '@/middlewares/rbac.middleware';
import { validate } from '@/middlewares/validate.middleware';
import { asyncHandler } from '@/utils/asyncHandler';
import { sendCreated, sendSuccess } from '@/utils/apiResponse';
import { buildMeta, getPagination } from '@/utils/pagination';
import { AuthRequest } from '@/types';

const router = Router();
router.use(authenticate, authorize(RoleName.SALES, RoleName.ADMIN, RoleName.SUPER_ADMIN));

const createSchema = z.object({
  customerName: z.string().min(1),
  customerEmail: z.string().email().optional(),
  customerPhone: z.string().optional(),
  carId: z.string().optional(),
  source: z.string().optional(),
  notes: z.string().optional(),
});

router.post(
  '/',
  validate({ body: createSchema }),
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const lead = await prisma.salesLead.create({ data: { ...req.body, ownerId: req.user!.id } });
    sendCreated(res, lead, 'Lead created');
  }),
);

// Sales sees own leads (CRM board); admin sees all. Filter by status.
router.get(
  '/',
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const { page, limit, skip } = getPagination(req.query);
    const isAdmin = ['ADMIN', 'SUPER_ADMIN'].includes(req.user!.role);
    const status = req.query.status as LeadStatus | undefined;
    const where = {
      deletedAt: null,
      ...(isAdmin ? {} : { ownerId: req.user!.id }),
      ...(status ? { status } : {}),
    };
    const [data, total] = await Promise.all([
      prisma.salesLead.findMany({ where, skip, take: limit, orderBy: { updatedAt: 'desc' } }),
      prisma.salesLead.count({ where }),
    ]);
    sendSuccess(res, data, { meta: buildMeta(page, limit, total) });
  }),
);

// Update lead status / follow-up (pipeline movement)
router.patch(
  '/:id',
  validate({
    body: z.object({
      status: z.nativeEnum(LeadStatus).optional(),
      notes: z.string().optional(),
      nextFollowUpAt: z.string().datetime().optional(),
    }),
  }),
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const { nextFollowUpAt, ...rest } = req.body;
    const lead = await prisma.salesLead.update({
      where: { id: req.params.id },
      data: {
        ...rest,
        ...(nextFollowUpAt ? { nextFollowUpAt: new Date(nextFollowUpAt) } : {}),
        lastContactedAt: new Date(),
      },
    });
    sendSuccess(res, lead, { message: 'Lead updated' });
  }),
);

export default router;
