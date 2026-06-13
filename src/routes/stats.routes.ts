import { Router, Response } from 'express';
import { RoleName } from '@prisma/client';
import { prisma } from '@/config/prisma';
import { authenticate } from '@/middlewares/auth.middleware';
import { authorize } from '@/middlewares/rbac.middleware';
import { asyncHandler } from '@/utils/asyncHandler';
import { sendSuccess } from '@/utils/apiResponse';

const router = Router();

// Admin dashboard statistics
router.get(
  '/admin',
  authenticate,
  authorize(RoleName.ADMIN, RoleName.SUPER_ADMIN),
  asyncHandler(async (_req, res: Response) => {
    const [users, cars, published, sold, testDrives, loans, pendingInspections, transactions] = await Promise.all([
      prisma.user.count({ where: { deletedAt: null } }),
      prisma.car.count({ where: { deletedAt: null } }),
      prisma.car.count({ where: { deletedAt: null, status: 'PUBLISHED' } }),
      prisma.car.count({ where: { deletedAt: null, status: 'SOLD' } }),
      prisma.testDriveBooking.count({ where: { deletedAt: null } }),
      prisma.loanApplication.count({ where: { deletedAt: null } }),
      prisma.carInspection.count({ where: { deletedAt: null, status: 'SCHEDULED' } }),
      prisma.transaction.aggregate({ where: { deletedAt: null, status: { in: ['PAID', 'COMPLETED'] } }, _sum: { totalAmount: true } }),
    ]);
    sendSuccess(res, {
      users,
      cars,
      published,
      sold,
      testDrives,
      loans,
      pendingInspections,
      revenue: Number(transactions._sum.totalAmount ?? 0),
    });
  }),
);

export default router;
