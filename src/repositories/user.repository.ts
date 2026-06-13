import { Prisma } from '@prisma/client';
import { prisma } from '@/config/prisma';

/** Data-access layer for users. Excludes soft-deleted rows by default. */
export const userRepository = {
  findByEmail(email: string, includeDeleted = false) {
    return prisma.user.findFirst({
      where: { email, ...(includeDeleted ? {} : { deletedAt: null }) },
      include: { role: true },
    });
  },

  findById(id: string) {
    return prisma.user.findFirst({
      where: { id, deletedAt: null },
      include: { role: true },
    });
  },

  create(data: Prisma.UserCreateInput) {
    return prisma.user.create({ data, include: { role: true } });
  },

  update(id: string, data: Prisma.UserUpdateInput) {
    return prisma.user.update({ where: { id }, data, include: { role: true } });
  },

  softDelete(id: string) {
    return prisma.user.update({ where: { id }, data: { deletedAt: new Date() } });
  },

  async paginate(args: {
    where: Prisma.UserWhereInput;
    skip: number;
    take: number;
    orderBy: Prisma.UserOrderByWithRelationInput;
  }) {
    const [data, total] = await Promise.all([
      prisma.user.findMany({
        where: args.where,
        skip: args.skip,
        take: args.take,
        orderBy: args.orderBy,
        include: { role: true },
      }),
      prisma.user.count({ where: args.where }),
    ]);
    return { data, total };
  },
};
