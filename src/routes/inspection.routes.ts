import { Router, Response } from 'express';
import { z } from 'zod';
import { RoleName, InspectionStatus } from '@prisma/client';
import { prisma } from '@/config/prisma';
import { authenticate } from '@/middlewares/auth.middleware';
import { authorize } from '@/middlewares/rbac.middleware';
import { validate } from '@/middlewares/validate.middleware';
import { upload, uploadFiles } from '@/middlewares/upload.middleware';
import { asyncHandler } from '@/utils/asyncHandler';
import { sendCreated, sendSuccess } from '@/utils/apiResponse';
import { buildMeta, getPagination } from '@/utils/pagination';
import { writeAudit } from '@/services/audit.service';
import { AuthRequest } from '@/types';

const router = Router();
router.use(authenticate);

const staff = authorize(RoleName.ADMIN, RoleName.SUPER_ADMIN, RoleName.INSPECTOR);

// Schedule an inspection (admin) — links to a car or a sell request
router.post(
  '/',
  authorize(RoleName.ADMIN, RoleName.SUPER_ADMIN),
  validate({
    body: z.object({
      carId: z.string().optional(),
      sellRequestId: z.string().optional(),
      inspectorId: z.string().optional(),
      scheduledAt: z.string().datetime(),
      location: z.string().optional(),
    }),
  }),
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const { scheduledAt, ...rest } = req.body;
    const inspection = await prisma.carInspection.create({ data: { ...rest, scheduledAt: new Date(scheduledAt) } });
    sendCreated(res, inspection, 'Inspection scheduled');
  }),
);

// Inspector's schedule (or all for admin)
router.get(
  '/',
  staff,
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const { page, limit, skip } = getPagination(req.query);
    const isInspector = req.user!.role === RoleName.INSPECTOR;
    const where = { deletedAt: null, ...(isInspector ? { inspectorId: req.user!.id } : {}) };
    const [data, total] = await Promise.all([
      prisma.carInspection.findMany({
        where,
        skip,
        take: limit,
        orderBy: { scheduledAt: 'asc' },
        include: { car: { select: { id: true, title: true } }, sellRequest: { select: { id: true, brand: true, model: true } } },
      }),
      prisma.carInspection.count({ where }),
    ]);
    sendSuccess(res, data, { meta: buildMeta(page, limit, total) });
  }),
);

router.get(
  '/:id',
  staff,
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const inspection = await prisma.carInspection.findUnique({
      where: { id: req.params.id },
      include: { items: true, photos: true },
    });
    sendSuccess(res, inspection);
  }),
);

// Inspector submits the report: items, score, summary, photos
const submitSchema = z.object({
  overallScore: z.coerce.number().min(0).max(10),
  summary: z.string().optional(),
  items: z
    .array(
      z.object({
        category: z.string(),
        name: z.string(),
        score: z.coerce.number().min(0).max(10).optional(),
        condition: z.string().optional(),
        notes: z.string().optional(),
      }),
    )
    .default([]),
});

router.post(
  '/:id/report',
  staff,
  validate({ body: submitSchema }),
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const { items, overallScore, summary } = req.body;
    const inspection = await prisma.$transaction(async (tx) => {
      await tx.inspectionItem.deleteMany({ where: { inspectionId: req.params.id } });
      if (items.length) {
        await tx.inspectionItem.createMany({ data: items.map((i: object) => ({ ...i, inspectionId: req.params.id })) });
      }
      return tx.carInspection.update({
        where: { id: req.params.id },
        data: { overallScore, summary, status: InspectionStatus.COMPLETED, completedAt: new Date() },
        include: { items: true },
      });
    });
    await writeAudit({ userId: req.user?.id, action: 'SUBMIT_REPORT', entity: 'CarInspection', entityId: inspection.id });
    sendSuccess(res, inspection, { message: 'Inspection report submitted' });
  }),
);

// Upload condition photos
router.post(
  '/:id/photos',
  staff,
  upload.array('photos', 20),
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const files = (req.files as Express.Multer.File[]) ?? [];
    const uploaded = await uploadFiles(files);
    const created = await prisma.$transaction(
      uploaded.map((img) =>
        prisma.inspectionPhoto.create({ data: { inspectionId: req.params.id, url: img.url, publicId: img.publicId } }),
      ),
    );
    sendCreated(res, created, 'Photos uploaded');
  }),
);

export default router;
