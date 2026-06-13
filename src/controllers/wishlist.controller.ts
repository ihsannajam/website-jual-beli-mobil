import { Response } from 'express';
import { prisma } from '@/config/prisma';
import { sendCreated, sendSuccess } from '@/utils/apiResponse';
import { AuthRequest } from '@/types';

export const wishlistController = {
  async list(req: AuthRequest, res: Response) {
    const items = await prisma.wishlist.findMany({
      where: { userId: req.user!.id },
      orderBy: { createdAt: 'desc' },
      include: { car: { include: { images: { where: { isPrimary: true }, take: 1 } } } },
    });
    sendSuccess(res, items);
  },

  async add(req: AuthRequest, res: Response) {
    const item = await prisma.wishlist.upsert({
      where: { userId_carId: { userId: req.user!.id, carId: req.body.carId } },
      create: { userId: req.user!.id, carId: req.body.carId },
      update: {},
    });
    sendCreated(res, item, 'Added to wishlist');
  },

  async remove(req: AuthRequest, res: Response) {
    await prisma.wishlist.deleteMany({ where: { userId: req.user!.id, carId: req.params.carId } });
    sendSuccess(res, null, { message: 'Removed from wishlist' });
  },
};
