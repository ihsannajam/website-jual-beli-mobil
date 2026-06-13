import { RoleName } from '@prisma/client';
import { Request } from 'express';

export interface JwtPayload {
  sub: string; // user id
  email: string;
  role: RoleName;
}

export interface AuthUser {
  id: string;
  email: string;
  role: RoleName;
}

// Express Request augmented with the authenticated user.
export interface AuthRequest extends Request {
  user?: AuthUser;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface Paginated<T> {
  data: T[];
  meta: PaginationMeta;
}
