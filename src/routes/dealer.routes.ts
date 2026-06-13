import { Router, Response } from 'express';
import { z } from 'zod';
import { RoleName } from '@prisma/client';
import { prisma } from '@/config/prisma';
import { authenticate } from '@/middlewares/auth.middleware';
import { authorize } from '@/middlewares/rbac.middleware';
import { validate } from '@/middlewares/validate.middleware';
import { asyncHandler } from '@/utils/asyncHandler';
import { sendSuccess } from '@/utils/apiResponse';
import { ApiError } from '@/utils/ApiError';
import { AuthRequest } from '@/types';

const router = Router();
router.use(authenticate);

// Dealer dashboard: own profile + cars + transaction summary
router.get(
  '/me/dashboard',
  authorize(RoleName.DEALER),
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const dealer = await prisma.dealer.findUnique({ where: { userId: req.user!.id } });
    if (!dealer) throw ApiError.notFound('Dealer profile not found');
    const [carCount, cars] = await Promise.all([
      prisma.car.count({ where: { dealerId: dealer.id, deletedAt: null } }),
      prisma.car.findMany({ where: { dealerId: dealer.id, deletedAt: null }, take: 10, orderBy: { createdAt: 'desc' } }),
    ]);
    sendSuccess(res, { dealer, stats: { carCount }, recentCars: cars });
  }),
);

// Update own dealer profile
router.patch(
  '/me',
  authorize(RoleName.DEALER),
  validate({
    body: z.object({
      companyName: z.string().optional(),
      address: z.string().optional(),
      city: z.string().optional(),
      province: z.string().optional(),
      phone: z.string().optional(),
      description: z.string().optional(),
      logoUrl: z.string().url().optional(),
    }),
  }),
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const dealer = await prisma.dealer.update({ where: { userId: req.user!.id }, data: req.body });
    sendSuccess(res, dealer, { message: 'Profile updated' });
  }),
);

// Admin: list dealers
router.get(
  '/',
  authorize(RoleName.ADMIN, RoleName.SUPER_ADMIN),
  asyncHandler(async (_req, res: Response) => {
    const dealers = await prisma.dealer.findMany({ where: { deletedAt: null }, include: { user: { select: { email: true, fullName: true } } } });
    sendSuccess(res, dealers);
  }),
);

export default router;
