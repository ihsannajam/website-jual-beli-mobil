import { RoleName } from '@prisma/client';
import { NextFunction, Response } from 'express';
import { AuthRequest } from '@/types';
import { ApiError } from '@/utils/ApiError';

/** Allow only the given roles. SUPER_ADMIN always passes. */
export function authorize(...roles: RoleName[]) {
  return (req: AuthRequest, _res: Response, next: NextFunction) => {
    if (!req.user) throw ApiError.unauthorized();
    if (req.user.role === RoleName.SUPER_ADMIN) return next();
    if (!roles.includes(req.user.role)) {
      throw ApiError.forbidden('You do not have permission to perform this action');
    }
    next();
  };
}

export const isAdmin = authorize(RoleName.ADMIN, RoleName.SUPER_ADMIN);
