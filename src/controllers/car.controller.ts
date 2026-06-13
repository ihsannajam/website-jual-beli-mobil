import { Request, Response } from 'express';
import { carService } from '@/services/car.service';
import { writeAudit } from '@/services/audit.service';
import { uploadFiles } from '@/middlewares/upload.middleware';
import { prisma } from '@/config/prisma';
import { sendCreated, sendSuccess } from '@/utils/apiResponse';
import { AuthRequest } from '@/types';

export const carController = {
  async list(req: Request, res: Response) {
    const { data, meta } = await carService.list(req.query);
    sendSuccess(res, data, { meta });
  },

  async getBySlug(req: Request, res: Response) {
    const car = await carService.getBySlug(req.params.slug);
    sendSuccess(res, car);
  },

  async getById(req: Request, res: Response) {
    const car = await carService.getById(req.params.id);
    sendSuccess(res, car);
  },

  async create(req: AuthRequest, res: Response) {
    const car = await carService.create(req.body, req.user?.id);
    await writeAudit({ userId: req.user?.id, action: 'CREATE', entity: 'Car', entityId: car.id, after: car as never });
    sendCreated(res, car, 'Car created');
  },

  async update(req: AuthRequest, res: Response) {
    const car = await carService.update(req.params.id, req.body);
    await writeAudit({ userId: req.user?.id, action: 'UPDATE', entity: 'Car', entityId: car.id, after: car as never });
    sendSuccess(res, car, { message: 'Car updated' });
  },

  async remove(req: AuthRequest, res: Response) {
    await carService.remove(req.params.id);
    await writeAudit({ userId: req.user?.id, action: 'DELETE', entity: 'Car', entityId: req.params.id });
    sendSuccess(res, null, { message: 'Car deleted' });
  },

  /** Upload one or more images for a car (multipart form-data, field "images"). */
  async uploadImages(req: AuthRequest, res: Response) {
    const files = (req.files as Express.Multer.File[]) ?? [];
    const carId = req.params.id;
    const uploaded = await uploadFiles(files);
    const created = await prisma.$transaction(
      uploaded.map((img, idx) =>
        prisma.carImage.create({
          data: { carId, url: img.url, publicId: img.publicId, sortOrder: idx, isPrimary: idx === 0 },
        }),
      ),
    );
    sendCreated(res, created, 'Images uploaded');
  },
};
