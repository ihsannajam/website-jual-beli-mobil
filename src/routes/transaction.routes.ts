import { Router, Response } from 'express';
import { z } from 'zod';
import { Prisma, RoleName, PaymentMethod } from '@prisma/client';
import { prisma } from '@/config/prisma';
import { authenticate } from '@/middlewares/auth.middleware';
import { authorize } from '@/middlewares/rbac.middleware';
import { validate } from '@/middlewares/validate.middleware';
import { asyncHandler } from '@/utils/asyncHandler';
import { sendCreated, sendSuccess } from '@/utils/apiResponse';
import { buildMeta, getPagination } from '@/utils/pagination';
import { ApiError } from '@/utils/ApiError';
import { AuthRequest } from '@/types';

const router = Router();
router.use(authenticate);

const staff = authorize(RoleName.ADMIN, RoleName.SUPER_ADMIN, RoleName.SALES);

// Create a transaction (staff) — reserves the car
router.post(
  '/',
  staff,
  validate({
    body: z.object({
      carId: z.string(),
      customerId: z.string(),
      totalAmount: z.number().positive(),
      loanApplicationId: z.string().optional(),
    }),
  }),
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const { carId, customerId, totalAmount, loanApplicationId } = req.body;
    const car = await prisma.car.findFirst({ where: { id: carId, deletedAt: null } });
    if (!car) throw ApiError.notFound('Car not found');

    const trx = await prisma.$transaction(async (tx) => {
      const created = await tx.transaction.create({
        data: {
          reference: `TRX-${Date.now()}`,
          carId,
          customerId,
          loanApplicationId: loanApplicationId || null,
          totalAmount: new Prisma.Decimal(totalAmount),
        },
      });
      await tx.car.update({ where: { id: carId }, data: { status: 'RESERVED' } });
      return created;
    });
    sendCreated(res, trx, 'Transaction created');
  }),
);

// List — customer sees own; staff see all
router.get(
  '/',
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const { page, limit, skip } = getPagination(req.query);
    const isStaff = ['ADMIN', 'SUPER_ADMIN', 'SALES'].includes(req.user!.role);
    const where = { deletedAt: null, ...(isStaff ? {} : { customerId: req.user!.id }) };
    const [data, total] = await Promise.all([
      prisma.transaction.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: { car: { select: { id: true, title: true, slug: true } }, payments: true },
      }),
      prisma.transaction.count({ where }),
    ]);
    sendSuccess(res, data, { meta: buildMeta(page, limit, total) });
  }),
);

// Record a payment against a transaction
router.post(
  '/:id/payments',
  staff,
  validate({ body: z.object({ amount: z.number().positive(), method: z.nativeEnum(PaymentMethod), reference: z.string().optional() }) }),
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const { amount, method, reference } = req.body;
    const result = await prisma.$transaction(async (tx) => {
      const payment = await tx.payment.create({
        data: { transactionId: req.params.id, amount: new Prisma.Decimal(amount), method, reference, status: 'SUCCESS', paidAt: new Date() },
      });
      const trx = await tx.transaction.findUniqueOrThrow({ where: { id: req.params.id }, include: { payments: true } });
      const paid = trx.payments.reduce((sum, p) => sum + Number(p.amount), 0);
      const total = Number(trx.totalAmount);
      const status = paid >= total ? 'PAID' : paid > 0 ? 'PARTIALLY_PAID' : 'PENDING';
      await tx.transaction.update({ where: { id: trx.id }, data: { paidAmount: new Prisma.Decimal(paid), status } });
      if (status === 'PAID') await tx.car.update({ where: { id: trx.carId }, data: { status: 'SOLD' } });
      return payment;
    });
    sendCreated(res, result, 'Payment recorded');
  }),
);

export default router;
