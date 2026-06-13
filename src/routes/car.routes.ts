import { Router } from 'express';
import { RoleName } from '@prisma/client';
import { carController } from '@/controllers/car.controller';
import { authenticate } from '@/middlewares/auth.middleware';
import { authorize } from '@/middlewares/rbac.middleware';
import { validate } from '@/middlewares/validate.middleware';
import { upload } from '@/middlewares/upload.middleware';
import { asyncHandler } from '@/utils/asyncHandler';
import {
  carQuerySchema,
  createCarSchema,
  idParamSchema,
  slugParamSchema,
  updateCarSchema,
} from '@/validations/car.validation';

const router = Router();
const manager = authorize(RoleName.ADMIN, RoleName.SUPER_ADMIN, RoleName.DEALER);

// Public
router.get('/', validate({ query: carQuerySchema }), asyncHandler(carController.list));
router.get('/slug/:slug', validate({ params: slugParamSchema }), asyncHandler(carController.getBySlug));
router.get('/:id', validate({ params: idParamSchema }), asyncHandler(carController.getById));

// Protected (admin / dealer)
router.post('/', authenticate, manager, validate({ body: createCarSchema }), asyncHandler(carController.create));
router.patch('/:id', authenticate, manager, validate({ params: idParamSchema, body: updateCarSchema }), asyncHandler(carController.update));
router.delete('/:id', authenticate, manager, validate({ params: idParamSchema }), asyncHandler(carController.remove));
router.post('/:id/images', authenticate, manager, validate({ params: idParamSchema }), upload.array('images', 12), asyncHandler(carController.uploadImages));

export default router;
