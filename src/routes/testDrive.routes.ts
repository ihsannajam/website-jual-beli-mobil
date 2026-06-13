import { Router } from 'express';
import { z } from 'zod';
import { RoleName, TestDriveStatus } from '@prisma/client';
import { testDriveController } from '@/controllers/testDrive.controller';
import { authenticate } from '@/middlewares/auth.middleware';
import { authorize } from '@/middlewares/rbac.middleware';
import { validate } from '@/middlewares/validate.middleware';
import { asyncHandler } from '@/utils/asyncHandler';

const router = Router();
router.use(authenticate);

const bookSchema = z.object({
  carId: z.string().min(1),
  scheduledAt: z.string().datetime(),
  location: z.string().optional(),
  notes: z.string().optional(),
});

router.get('/', asyncHandler(testDriveController.list));
router.post('/', validate({ body: bookSchema }), asyncHandler(testDriveController.book));
router.patch(
  '/:id/status',
  authorize(RoleName.ADMIN, RoleName.SUPER_ADMIN, RoleName.SALES),
  validate({ body: z.object({ status: z.nativeEnum(TestDriveStatus) }) }),
  asyncHandler(testDriveController.updateStatus),
);

export default router;
