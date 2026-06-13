import { Router } from 'express';
import { z } from 'zod';
import { wishlistController } from '@/controllers/wishlist.controller';
import { authenticate } from '@/middlewares/auth.middleware';
import { validate } from '@/middlewares/validate.middleware';
import { asyncHandler } from '@/utils/asyncHandler';

const router = Router();
router.use(authenticate);

router.get('/', asyncHandler(wishlistController.list));
router.post('/', validate({ body: z.object({ carId: z.string().min(1) }) }), asyncHandler(wishlistController.add));
router.delete('/:carId', asyncHandler(wishlistController.remove));

export default router;
