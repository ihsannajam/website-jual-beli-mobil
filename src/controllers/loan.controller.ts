import { Request, Response } from 'express';
import { Prisma } from '@prisma/client';
import { prisma } from '@/config/prisma';
import { simulateLoan } from '@/utils/loan';
import { sendCreated, sendSuccess } from '@/utils/apiResponse';
import { getPagination, buildMeta } from '@/utils/pagination';
import { AuthRequest } from '@/types';

export const loanController = {
  /** Public installment simulator. */
  simulate(req: Request, res: Response) {
    const { carPrice, downPayment, tenorMonths, interestRate } = req.query as never;
    const result = simulateLoan(
      Number(carPrice),
      Number(downPayment),
      Number(tenorMonths),
      Number(interestRate ?? 6),
    );
    sendSuccess(res, result);
  },

  async apply(req: AuthRequest, res: Response) {
    const { carId, carPrice, downPayment, tenorMonths, interestRate, income } = req.body;
    const sim = simulateLoan(carPrice, downPayment, tenorMonths, interestRate);
    const application = await prisma.loanApplication.create({
      data: {
        customerId: req.user!.id,
        carId: carId || null,
        carPrice: new Prisma.Decimal(carPrice),
        downPayment: new Prisma.Decimal(downPayment),
        tenorMonths,
        interestRate,
        monthlyInstallment: new Prisma.Decimal(sim.monthlyInstallment),
        income: income !== undefined ? new Prisma.Decimal(income) : null,
      },
    });
    sendCreated(res, application, 'Loan application submitted');
  },

  /** Customer sees their own applications; admins see all. */
  async list(req: AuthRequest, res: Response) {
    const { page, limit, skip } = getPagination(req.query);
    const isStaff = ['ADMIN', 'SUPER_ADMIN', 'SALES'].includes(req.user!.role);
    const where = {
      deletedAt: null,
      ...(isStaff ? {} : { customerId: req.user!.id }),
    };
    const [data, total] = await Promise.all([
      prisma.loanApplication.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: { car: { select: { id: true, title: true, slug: true } } },
      }),
      prisma.loanApplication.count({ where }),
    ]);
    sendSuccess(res, data, { meta: buildMeta(page, limit, total) });
  },
};
