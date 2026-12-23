import { Request, Response, NextFunction } from 'express';
import rateLimit from 'express-rate-limit';
import { env } from '../config/env';
import { ForbiddenError } from '../utils/errors';

export const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: env.isTest ? 10000 : 400,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many requests. Please slow down and try again shortly.',
    code: 'RATE_LIMITED',
  },
});

export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: env.isTest ? 1000 : 25,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many authentication attempts. Please try again in 15 minutes.',
    code: 'AUTH_RATE_LIMITED',
  },
});

/**
 * Validates Origin/Referer on state-changing requests to mitigate CSRF when using cookie auth.
 * Exempts Stripe webhook requests (verified via HMAC signature).
 */
export function csrfOriginCheck(req: Request, _res: Response, next: NextFunction) {
  const safeMethods = ['GET', 'HEAD', 'OPTIONS'];
  if (safeMethods.includes(req.method) || env.isTest) {
    return next();
  }
  if (req.originalUrl.startsWith('/api/v1/payments/webhook')) {
    return next();
  }

  const origin = req.headers.origin;
  if (!origin) {
    // Allow non-browser API clients (curl, server-to-server) without Origin header
    return next();
  }

  if (!env.corsOrigins.includes(origin) && origin !== env.FRONTEND_URL) {
    return next(ForbiddenError('Invalid request origin', 'CSRF_ORIGIN_MISMATCH'));
  }

  return next();
}
