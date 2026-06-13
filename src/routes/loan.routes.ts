import { Router } from 'express';
import { loanController } from '@/controllers/loan.controller';
import { authenticate } from '@/middlewares/auth.middleware';
import { validate } from '@/middlewares/validate.middleware';
import { asyncHandler } from '@/utils/asyncHandler';
import { loanApplicationSchema, simulateSchema } from '@/validations/loan.validation';

const router = Router();

// Public simulator
router.get('/simulate', validate({ query: simulateSchema }), asyncHandler(loanController.simulate));

// Authenticated applications
router.post('/applications', authenticate, validate({ body: loanApplicationSchema }), asyncHandler(loanController.apply));
router.get('/applications', authenticate, asyncHandler(loanController.list));

export default router;
