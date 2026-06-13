import { Response } from 'express';
import { prisma } from '@/config/prisma';
import { writeAudit } from '@/services/audit.service';
import { sendCreated, sendSuccess } from '@/utils/apiResponse';
import { buildMeta, getPagination } from '@/utils/pagination';
import { ApiError } from '@/utils/ApiError';
import { AuthRequest } from '@/types';

export const testDriveController = {
  async book(req: AuthRequest, res: Response) {
    const { carId, scheduledAt, location, notes } = req.body;
    const car = await prisma.car.findFirst({ where: { id: carId, deletedAt: null } });
    if (!car) throw ApiError.notFound('Car not found');

    const booking = await prisma.testDriveBooking.create({
      data: {
        carId,
        customerId: req.user!.id,
        scheduledAt: new Date(scheduledAt),
        location,
        notes,
      },
    });
    await prisma.notification.create({
      data: {
        userId: req.user!.id,
        type: 'TEST_DRIVE',
        title: 'Test drive requested',
        message: `Your test drive for ${car.title} is pending confirmation.`,
      },
    });
    await writeAudit({ userId: req.user!.id, action: 'CREATE', entity: 'TestDriveBooking', entityId: booking.id });
    sendCreated(res, booking, 'Test drive booked');
  },

  async list(req: AuthRequest, res: Response) {
    const { page, limit, skip } = getPagination(req.query);
    const isStaff = ['ADMIN', 'SUPER_ADMIN', 'SALES'].includes(req.user!.role);
    const where = { deletedAt: null, ...(isStaff ? {} : { customerId: req.user!.id }) };
    const [data, total] = await Promise.all([
      prisma.testDriveBooking.findMany({
        where,
        skip,
        take: limit,
        orderBy: { scheduledAt: 'desc' },
        include: { car: { select: { id: true, title: true, slug: true } } },
      }),
      prisma.testDriveBooking.count({ where }),
    ]);
    sendSuccess(res, data, { meta: buildMeta(page, limit, total) });
  },

  async updateStatus(req: AuthRequest, res: Response) {
    const booking = await prisma.testDriveBooking.update({
      where: { id: req.params.id },
      data: { status: req.body.status },
    });
    sendSuccess(res, booking, { message: 'Status updated' });
  },
};
