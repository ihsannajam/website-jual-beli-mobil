import { Request, Response } from 'express';
import { authService } from '@/services/auth.service';
import { writeAudit } from '@/services/audit.service';
import { sendCreated, sendSuccess } from '@/utils/apiResponse';
import { AuthRequest } from '@/types';

const REFRESH_COOKIE = 'refreshToken';
const cookieOpts = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax' as const,
  maxAge: 7 * 24 * 60 * 60 * 1000,
  path: '/',
};

function ctxOf(req: Request) {
  return { userAgent: req.headers['user-agent'], ipAddress: req.ip };
}

export const authController = {
  async register(req: Request, res: Response) {
    const result = await authService.register(req.body, ctxOf(req));
    res.cookie(REFRESH_COOKIE, result.refreshToken, cookieOpts);
    await writeAudit({ userId: result.user.id, action: 'REGISTER', entity: 'User', entityId: result.user.id, ...ctxOf(req) });
    sendCreated(res, result, 'Registration successful');
  },

  async login(req: Request, res: Response) {
    const result = await authService.login(req.body.email, req.body.password, ctxOf(req));
    res.cookie(REFRESH_COOKIE, result.refreshToken, cookieOpts);
    await writeAudit({ userId: result.user.id, action: 'LOGIN', entity: 'User', entityId: result.user.id, ...ctxOf(req) });
    sendSuccess(res, result, { message: 'Login successful' });
  },

  async refresh(req: Request, res: Response) {
    const token = req.cookies?.[REFRESH_COOKIE] ?? req.body.refreshToken;
    const result = await authService.refresh(token, ctxOf(req));
    res.cookie(REFRESH_COOKIE, result.refreshToken, cookieOpts);
    sendSuccess(res, result, { message: 'Token refreshed' });
  },

  async logout(req: Request, res: Response) {
    const token = req.cookies?.[REFRESH_COOKIE] ?? req.body.refreshToken;
    await authService.logout(token);
    res.clearCookie(REFRESH_COOKIE, { path: '/' });
    sendSuccess(res, null, { message: 'Logged out' });
  },

  async me(req: AuthRequest, res: Response) {
    const user = await authService.me(req.user!.id);
    sendSuccess(res, user);
  },

  async forgotPassword(req: Request, res: Response) {
    const result = await authService.forgotPassword(req.body.email);
    sendSuccess(res, result, { message: 'If the email exists, a reset link has been sent' });
  },

  async resetPassword(req: Request, res: Response) {
    await authService.resetPassword(req.body.token, req.body.password);
    sendSuccess(res, null, { message: 'Password has been reset' });
  },
};
