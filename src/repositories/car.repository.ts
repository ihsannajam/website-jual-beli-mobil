import { Prisma } from '@prisma/client';
import { prisma } from '@/config/prisma';

const carInclude = {
  images: { orderBy: { sortOrder: 'asc' } },
  specification: true,
  dealer: { select: { id: true, companyName: true, city: true, logoUrl: true } },
} satisfies Prisma.CarInclude;

export const carRepository = {
  async paginate(args: {
    where: Prisma.CarWhereInput;
    skip: number;
    take: number;
    orderBy: Prisma.CarOrderByWithRelationInput;
  }) {
    const [data, total] = await Promise.all([
      prisma.car.findMany({
        where: args.where,
        skip: args.skip,
        take: args.take,
        orderBy: args.orderBy,
        include: { images: { where: { isPrimary: true }, take: 1 } },
      }),
      prisma.car.count({ where: args.where }),
    ]);
    return { data, total };
  },

  findById(id: string) {
    return prisma.car.findFirst({
      where: { id, deletedAt: null },
      include: {
        ...carInclude,
        inspections: {
          where: { status: 'COMPLETED' },
          include: { items: true, photos: true },
          orderBy: { completedAt: 'desc' },
          take: 1,
        },
      },
    });
  },

  findBySlug(slug: string) {
    return prisma.car.findFirst({
      where: { slug, deletedAt: null },
      include: {
        ...carInclude,
        inspections: {
          where: { status: 'COMPLETED' },
          include: { items: true, photos: true },
          orderBy: { completedAt: 'desc' },
          take: 1,
        },
      },
    });
  },

  create(data: Prisma.CarCreateInput) {
    return prisma.car.create({ data, include: carInclude });
  },

  update(id: string, data: Prisma.CarUpdateInput) {
    return prisma.car.update({ where: { id }, data, include: carInclude });
  },

  softDelete(id: string) {
    return prisma.car.update({
      where: { id },
      data: { deletedAt: new Date(), status: 'ARCHIVED' },
    });
  },

  incrementView(id: string) {
    return prisma.car.update({ where: { id }, data: { viewCount: { increment: 1 } } });
  },
};
