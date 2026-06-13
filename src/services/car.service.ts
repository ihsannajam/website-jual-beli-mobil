import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { carRepository } from '@/repositories/car.repository';
import { ApiError } from '@/utils/ApiError';
import { buildMeta, getPagination, parseSort, slugify } from '@/utils/pagination';
import { carQuerySchema, createCarSchema, updateCarSchema } from '@/validations/car.validation';

type CarQuery = z.infer<typeof carQuerySchema>;
type CreateCarInput = z.infer<typeof createCarSchema>;
type UpdateCarInput = z.infer<typeof updateCarSchema>;

const SORTABLE = ['price', 'year', 'mileage', 'createdAt', 'viewCount'];

function buildWhere(q: CarQuery): Prisma.CarWhereInput {
  const where: Prisma.CarWhereInput = { deletedAt: null };

  // Public browsing defaults to PUBLISHED; admins can pass any status.
  where.status = q.status ?? 'PUBLISHED';

  if (q.search) {
    where.OR = [
      { title: { contains: q.search, mode: 'insensitive' } },
      { brand: { contains: q.search, mode: 'insensitive' } },
      { model: { contains: q.search, mode: 'insensitive' } },
    ];
  }
  if (q.brand) where.brand = { equals: q.brand, mode: 'insensitive' };
  if (q.model) where.model = { equals: q.model, mode: 'insensitive' };
  if (q.color) where.color = { equals: q.color, mode: 'insensitive' };
  if (q.city) where.city = { equals: q.city, mode: 'insensitive' };
  if (q.province) where.province = { equals: q.province, mode: 'insensitive' };
  if (q.transmission) where.transmission = q.transmission;
  if (q.fuelType) where.fuelType = q.fuelType;
  if (q.featured !== undefined) where.isFeatured = q.featured;

  if (q.yearMin || q.yearMax) {
    where.year = { ...(q.yearMin ? { gte: q.yearMin } : {}), ...(q.yearMax ? { lte: q.yearMax } : {}) };
  }
  if (q.priceMin || q.priceMax) {
    where.price = { ...(q.priceMin ? { gte: q.priceMin } : {}), ...(q.priceMax ? { lte: q.priceMax } : {}) };
  }
  if (q.mileageMax) where.mileage = { lte: q.mileageMax };

  return where;
}

export const carService = {
  async list(query: Record<string, unknown>) {
    const q = carQuerySchema.parse(query);
    const { page, limit, skip } = getPagination(query);
    const where = buildWhere(q);
    const orderBy = parseSort(q.sort, SORTABLE);

    const { data, total } = await carRepository.paginate({ where, skip, take: limit, orderBy });
    return { data, meta: buildMeta(page, limit, total) };
  },

  async getBySlug(slug: string) {
    const car = await carRepository.findBySlug(slug);
    if (!car) throw ApiError.notFound('Car not found');
    void carRepository.incrementView(car.id); // fire-and-forget
    return car;
  },

  async getById(id: string) {
    const car = await carRepository.findById(id);
    if (!car) throw ApiError.notFound('Car not found');
    return car;
  },

  async create(input: CreateCarInput, sellerId?: string) {
    const { specification, dealerId, ...rest } = input;
    return carRepository.create({
      ...rest,
      price: new Prisma.Decimal(rest.price),
      slug: slugify(`${rest.brand}-${rest.model}-${rest.year}`),
      ...(sellerId ? { seller: { connect: { id: sellerId } } } : {}),
      ...(dealerId ? { dealer: { connect: { id: dealerId } } } : {}),
      ...(specification ? { specification: { create: specification } } : {}),
    });
  },

  async update(id: string, input: UpdateCarInput) {
    await this.getById(id);
    const { specification, dealerId, price, ...rest } = input;
    return carRepository.update(id, {
      ...rest,
      ...(price !== undefined ? { price: new Prisma.Decimal(price) } : {}),
      ...(dealerId ? { dealer: { connect: { id: dealerId } } } : {}),
      ...(specification ? { specification: { upsert: { create: specification, update: specification } } } : {}),
    });
  },

  async remove(id: string) {
    await this.getById(id);
    return carRepository.softDelete(id);
  },
};
