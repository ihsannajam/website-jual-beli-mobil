import { RoleName, User } from '@prisma/client';
import { prisma } from '@/config/prisma';
import { env } from '@/config/env';
import { ApiError } from '@/utils/ApiError';
import { comparePassword, hashPassword } from '@/utils/password';
import {
  hashToken,
  randomToken,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from '@/utils/jwt';
import { userRepository } from '@/repositories/user.repository';
import { JwtPayload } from '@/types';

interface SessionContext {
  userAgent?: string;
  ipAddress?: string;
}

function toPayload(user: User & { role: { name: RoleName } }): JwtPayload {
  return { sub: user.id, email: user.email, role: user.role.name };
}

function publicUser(user: User & { role: { name: RoleName } }) {
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    phone: user.phone,
    avatarUrl: user.avatarUrl,
    role: user.role.name,
    isActive: user.isActive,
  };
}

async function issueTokens(
  user: User & { role: { name: RoleName } },
  ctx: SessionContext,
) {
  const payload = toPayload(user);
  const accessToken = signAccessToken(payload);
  const refreshToken = signRefreshToken(payload);

  // Persist a hashed refresh token so it can be revoked.
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + 7);
  await prisma.refreshToken.create({
    data: {
      token: hashToken(refreshToken),
      userId: user.id,
      userAgent: ctx.userAgent,
      ipAddress: ctx.ipAddress,
      expiresAt,
    },
  });

  return { accessToken, refreshToken };
}

export const authService = {
  async register(input: {
    fullName: string;
    email: string;
    phone?: string;
    password: string;
  }, ctx: SessionContext) {
    const existing = await userRepository.findByEmail(input.email, true);
    if (existing) throw ApiError.conflict('Email is already registered');

    const customerRole = await prisma.role.findUnique({ where: { name: RoleName.CUSTOMER } });
    if (!customerRole) throw ApiError.internal('CUSTOMER role not seeded');

    const user = await userRepository.create({
      fullName: input.fullName,
      email: input.email,
      phone: input.phone,
      passwordHash: await hashPassword(input.password),
      role: { connect: { id: customerRole.id } },
    });

    const tokens = await issueTokens(user, ctx);
    return { user: publicUser(user), ...tokens };
  },

  async login(email: string, password: string, ctx: SessionContext) {
    const user = await userRepository.findByEmail(email);
    if (!user) throw ApiError.unauthorized('Invalid credentials');
    if (!user.isActive) throw ApiError.forbidden('Account is disabled');

    const ok = await comparePassword(password, user.passwordHash);
    if (!ok) throw ApiError.unauthorized('Invalid credentials');

    const tokens = await issueTokens(user, ctx);
    return { user: publicUser(user), ...tokens };
  },

  async refresh(refreshToken: string, ctx: SessionContext) {
    let payload: JwtPayload;
    try {
      payload = verifyRefreshToken(refreshToken);
    } catch {
      throw ApiError.unauthorized('Invalid refresh token');
    }

    const hashed = hashToken(refreshToken);
    const stored = await prisma.refreshToken.findUnique({ where: { token: hashed } });
    if (!stored || stored.revokedAt || stored.expiresAt < new Date()) {
      throw ApiError.unauthorized('Refresh token expired or revoked');
    }

    const user = await userRepository.findById(payload.sub);
    if (!user || !user.isActive) throw ApiError.unauthorized('User not found');

    // Rotate: revoke the old token, issue a new pair.
    await prisma.refreshToken.update({
      where: { id: stored.id },
      data: { revokedAt: new Date() },
    });
    const tokens = await issueTokens(user, ctx);
    return { user: publicUser(user), ...tokens };
  },

  async logout(refreshToken?: string) {
    if (!refreshToken) return;
    const hashed = hashToken(refreshToken);
    await prisma.refreshToken.updateMany({
      where: { token: hashed, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  },

  async me(userId: string) {
    const user = await userRepository.findById(userId);
    if (!user) throw ApiError.notFound('User not found');
    return publicUser(user);
  },

  async forgotPassword(email: string) {
    const user = await userRepository.findByEmail(email);
    // Always succeed to avoid leaking which emails exist.
    if (!user) return { resetToken: null };

    const raw = randomToken();
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1h
    await prisma.passwordResetToken.create({
      data: { token: hashToken(raw), userId: user.id, expiresAt },
    });
    // In production, email `raw` as a link. Returned here for dev convenience.
    return { resetToken: env.isProd ? null : raw };
  },

  async resetPassword(token: string, newPassword: string) {
    const hashed = hashToken(token);
    const record = await prisma.passwordResetToken.findUnique({ where: { token: hashed } });
    if (!record || record.usedAt || record.expiresAt < new Date()) {
      throw ApiError.badRequest('Invalid or expired reset token');
    }
    await prisma.$transaction([
      prisma.user.update({
        where: { id: record.userId },
        data: { passwordHash: await hashPassword(newPassword) },
      }),
      prisma.passwordResetToken.update({
        where: { id: record.id },
        data: { usedAt: new Date() },
      }),
      // Revoke all sessions on password change.
      prisma.refreshToken.updateMany({
        where: { userId: record.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
    ]);
  },
};
