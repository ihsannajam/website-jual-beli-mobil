import { Response } from 'express';
import { PaginationMeta } from '@/types';

interface SuccessOptions {
  message?: string;
  meta?: PaginationMeta | Record<string, unknown>;
  statusCode?: number;
}

export function sendSuccess<T>(res: Response, data: T, opts: SuccessOptions = {}) {
  const { message = 'OK', meta, statusCode = 200 } = opts;
  return res.status(statusCode).json({
    success: true,
    message,
    data,
    ...(meta ? { meta } : {}),
  });
}

export function sendCreated<T>(res: Response, data: T, message = 'Created') {
  return sendSuccess(res, data, { message, statusCode: 201 });
}
