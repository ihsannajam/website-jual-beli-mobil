import { z } from 'zod';
import { CarStatus, FuelType, Transmission } from '@prisma/client';

export const carQuerySchema = z.object({
  page: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().positive().max(100).optional(),
  search: z.string().optional(),
  brand: z.string().optional(),
  model: z.string().optional(),
  yearMin: z.coerce.number().int().optional(),
  yearMax: z.coerce.number().int().optional(),
  priceMin: z.coerce.number().optional(),
  priceMax: z.coerce.number().optional(),
  mileageMax: z.coerce.number().int().optional(),
  transmission: z.nativeEnum(Transmission).optional(),
  fuelType: z.nativeEnum(FuelType).optional(),
  color: z.string().optional(),
  city: z.string().optional(),
  province: z.string().optional(),
  status: z.nativeEnum(CarStatus).optional(),
  featured: z.coerce.boolean().optional(),
  // sort=price:asc | year:desc | createdAt:desc | mileage:asc
  sort: z.string().optional(),
});

export const createCarSchema = z.object({
  title: z.string().min(3),
  brand: z.string().min(1),
  model: z.string().min(1),
  variant: z.string().optional(),
  year: z.number().int().min(1950).max(new Date().getFullYear() + 1),
  price: z.number().positive(),
  mileage: z.number().int().nonnegative(),
  transmission: z.nativeEnum(Transmission),
  fuelType: z.nativeEnum(FuelType),
  color: z.string().min(1),
  city: z.string().min(1),
  province: z.string().min(1),
  description: z.string().optional(),
  status: z.nativeEnum(CarStatus).optional(),
  isFeatured: z.boolean().optional(),
  dealerId: z.string().optional(),
  specification: z
    .object({
      engineCc: z.number().int().optional(),
      horsepower: z.number().int().optional(),
      torque: z.number().int().optional(),
      seats: z.number().int().optional(),
      doors: z.number().int().optional(),
      driveType: z.string().optional(),
      bodyType: z.string().optional(),
      numberOfOwners: z.number().int().optional(),
      features: z.array(z.string()).optional(),
    })
    .optional(),
});

export const updateCarSchema = createCarSchema.partial();

export const idParamSchema = z.object({ id: z.string().min(1) });
export const slugParamSchema = z.object({ slug: z.string().min(1) });
