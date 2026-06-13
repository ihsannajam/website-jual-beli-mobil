import { Router, Response } from 'express';
import { prisma } from '@/config/prisma';
import { authenticate } from '@/middlewares/auth.middleware';
import { asyncHandler } from '@/utils/asyncHandler';
import { sendSuccess } from '@/utils/apiResponse';
import { AuthRequest } from '@/types';

const router = Router();
router.use(authenticate);

router.get(
  '/',
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const items = await prisma.notification.findMany({
      where: { userId: req.user!.id },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
    const unread = await prisma.notification.count({ where: { userId: req.user!.id, isRead: false } });
    sendSuccess(res, items, { meta: { unread } });
  }),
);

router.patch(
  '/:id/read',
  asyncHandler(async (req: AuthRequest, res: Response) => {
    await prisma.notification.updateMany({ where: { id: req.params.id, userId: req.user!.id }, data: { isRead: true } });
    sendSuccess(res, null, { message: 'Marked as read' });
  }),
);

router.patch(
  '/read-all',
  asyncHandler(async (req: AuthRequest, res: Response) => {
    await prisma.notification.updateMany({ where: { userId: req.user!.id, isRead: false }, data: { isRead: true } });
    sendSuccess(res, null, { message: 'All marked as read' });
  }),
);

export default router;
