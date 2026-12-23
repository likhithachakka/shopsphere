import { Request, Response, NextFunction } from 'express';
import { Role } from '@prisma/client';
import { prisma } from '../config/prisma';
import { ACCESS_COOKIE_NAME, verifyAccessToken } from '../utils/auth';
import { ForbiddenError, UnauthorizedError } from '../utils/errors';

export async function requireAuth(req: Request, _res: Response, next: NextFunction) {
  try {
    const token =
      req.cookies?.[ACCESS_COOKIE_NAME] ||
      (req.headers.authorization?.startsWith('Bearer ')
        ? req.headers.authorization.slice(7)
        : undefined);

    if (!token) {
      return next(UnauthorizedError('Please sign in to continue', 'AUTH_REQUIRED'));
    }

    const payload = verifyAccessToken(token);
    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
      select: { id: true, email: true, role: true, isActive: true },
    });

    if (!user || !user.isActive) {
      return next(UnauthorizedError('Session expired or account deactivated', 'SESSION_INVALID'));
    }

    req.user = { id: user.id, email: user.email, role: user.role };
    return next();
  } catch {
    return next(UnauthorizedError('Invalid or expired session token', 'TOKEN_EXPIRED'));
  }
}

export function requireRole(...roles: Role[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) {
      return next(UnauthorizedError());
    }
    if (!roles.includes(req.user.role)) {
      return next(ForbiddenError('You do not have permission to perform this action'));
    }
    return next();
  };
}
