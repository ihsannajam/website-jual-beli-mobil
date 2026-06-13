import { Router, Response } from 'express';
import { z } from 'zod';
import { RoleName, SellRequestStatus, Transmission, FuelType } from '@prisma/client';
import { prisma } from '@/config/prisma';
import { authenticate } from '@/middlewares/auth.middleware';
import { authorize } from '@/middlewares/rbac.middleware';
import { validate } from '@/middlewares/validate.middleware';
import { upload, uploadFile, uploadFiles } from '@/middlewares/upload.middleware';
import { asyncHandler } from '@/utils/asyncHandler';
import { sendCreated, sendSuccess } from '@/utils/apiResponse';
import { buildMeta, getPagination } from '@/utils/pagination';
import { AuthRequest } from '@/types';

const router = Router();
router.use(authenticate);

const createSchema = z.object({
  brand: z.string().min(1),
  model: z.string().min(1),
  variant: z.string().optional(),
  year: z.coerce.number().int(),
  mileage: z.coerce.number().int(),
  transmission: z.nativeEnum(Transmission),
  fuelType: z.nativeEnum(FuelType),
  color: z.string().min(1),
  city: z.string().min(1),
  expectedPrice: z.coerce.number().optional(),
});

// Submit a sell request (with optional photo/STNK/BPKB uploads via multipart)
router.post(
  '/',
  upload.fields([
    { name: 'photos', maxCount: 10 },
    { name: 'stnk', maxCount: 1 },
    { name: 'bpkb', maxCount: 1 },
  ]),
  validate({ body: createSchema }),
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const files = req.files as Record<string, Express.Multer.File[]> | undefined;
    const photos = (await uploadFiles(files?.photos ?? [])).map((img) => img.url);
    const stnkUrl = files?.stnk?.[0] ? (await uploadFile(files.stnk[0])).url : undefined;
    const bpkbUrl = files?.bpkb?.[0] ? (await uploadFile(files.bpkb[0])).url : undefined;

    const request = await prisma.sellCarRequest.create({
      data: { ...req.body, customerId: req.user!.id, photos, stnkUrl, bpkbUrl },
    });
    sendCreated(res, request, 'Sell request submitted');
  }),
);

// List: customers see their own; staff see all
router.get(
  '/',
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const { page, limit, skip } = getPagination(req.query);
    const isStaff = ['ADMIN', 'SUPER_ADMIN', 'INSPECTOR', 'SALES'].includes(req.user!.role);
    const where = { deletedAt: null, ...(isStaff ? {} : { customerId: req.user!.id }) };
    const [data, total] = await Promise.all([
      prisma.sellCarRequest.findMany({ where, skip, take: limit, orderBy: { createdAt: 'desc' }, include: { inspection: true } }),
      prisma.sellCarRequest.count({ where }),
    ]);
    sendSuccess(res, data, { meta: buildMeta(page, limit, total) });
  }),
);

// Staff updates status / makes an offer
router.patch(
  '/:id',
  authorize(RoleName.ADMIN, RoleName.SUPER_ADMIN, RoleName.INSPECTOR),
  validate({ body: z.object({ status: z.nativeEnum(SellRequestStatus).optional(), offeredPrice: z.coerce.number().optional() }) }),
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const updated = await prisma.sellCarRequest.update({ where: { id: req.params.id }, data: req.body });
    sendSuccess(res, updated, { message: 'Updated' });
  }),
);

// Customer accepts / rejects an offer
router.patch(
  '/:id/offer',
  validate({ body: z.object({ accept: z.boolean() }) }),
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const updated = await prisma.sellCarRequest.update({
      where: { id: req.params.id },
      data: { status: req.body.accept ? SellRequestStatus.OFFER_ACCEPTED : SellRequestStatus.OFFER_REJECTED },
    });
    sendSuccess(res, updated, { message: 'Offer response saved' });
  }),
);

export default router;
