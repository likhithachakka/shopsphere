import { Router } from 'express';
import { asyncHandler } from '../utils/asyncHandler';
import {
  ACCESS_COOKIE_NAME,
  REFRESH_COOKIE_NAME,
  getCookieOptions,
  verifyAccessToken,
  verifyRefreshToken,
} from '../utils/auth';
import { sendSuccess } from '../utils/helpers';
import { validate } from '../middleware/validate';
import { requireAuth } from '../middleware/auth';
import { authLimiter } from '../middleware/security';
import {
  changePasswordSchema,
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  updateProfileSchema,
  verifyEmailSchema,
} from '../validators/auth.validator';
import * as authService from '../services/auth.service';

const router = Router();
const ACCESS_MAX_AGE = 15 * 60 * 1000;
const REFRESH_MAX_AGE = 7 * 24 * 60 * 60 * 1000;

function setAuthCookies(res: import('express').Response, accessToken: string, refreshToken: string) {
  res.cookie(ACCESS_COOKIE_NAME, accessToken, getCookieOptions(ACCESS_MAX_AGE));
  res.cookie(REFRESH_COOKIE_NAME, refreshToken, getCookieOptions(REFRESH_MAX_AGE));
}

function clearAuthCookies(res: import('express').Response) {
  const { maxAge: _unused, ...clearOpts } = getCookieOptions(0);
  res.clearCookie(ACCESS_COOKIE_NAME, clearOpts);
  res.clearCookie(REFRESH_COOKIE_NAME, clearOpts);
}

router.post(
  '/register',
  authLimiter,
  validate({ body: registerSchema }),
  asyncHandler(async (req, res) => {
    const result = await authService.registerUser(req.body);
    setAuthCookies(res, result.accessToken, result.refreshToken);
    return sendSuccess(
      res,
      { user: result.user, emailStatus: result.emailStatus },
      { statusCode: 201, message: 'Account created successfully.' },
    );
  }),
);

router.post(
  '/login',
  authLimiter,
  validate({ body: loginSchema }),
  asyncHandler(async (req, res) => {
    const result = await authService.loginUser(req.body);
    setAuthCookies(res, result.accessToken, result.refreshToken);
    return sendSuccess(res, { user: result.user }, { message: 'Signed in successfully.' });
  }),
);

router.post(
  '/logout',
  asyncHandler(async (req, res) => {
    let userId = req.user?.id;
    if (!userId) {
      const refreshCookie = req.cookies?.[REFRESH_COOKIE_NAME];
      const accessCookie = req.cookies?.[ACCESS_COOKIE_NAME];
      if (refreshCookie) {
        try {
          userId = verifyRefreshToken(refreshCookie).sub;
        } catch {
          // Ignore expired/invalid refresh cookie during logout
        }
      }
      if (!userId && accessCookie) {
        try {
          userId = verifyAccessToken(accessCookie).sub;
        } catch {
          // Ignore expired/invalid access cookie during logout
        }
      }
    }
    await authService.logoutUser(userId);
    clearAuthCookies(res);
    return sendSuccess(res, null, { message: 'Signed out successfully.' });
  }),
);

router.post(
  '/refresh',
  asyncHandler(async (req, res) => {
    const result = await authService.refreshSession(req.cookies?.[REFRESH_COOKIE_NAME]);
    setAuthCookies(res, result.accessToken, result.refreshToken);
    return sendSuccess(res, { user: result.user });
  }),
);

router.get(
  '/me',
  requireAuth,
  asyncHandler(async (req, res) => {
    const user = await authService.getUserProfile(req.user!.id);
    return sendSuccess(res, { user });
  }),
);

router.patch(
  '/profile',
  requireAuth,
  validate({ body: updateProfileSchema }),
  asyncHandler(async (req, res) => {
    const user = await authService.updateUserProfile(req.user!.id, req.body);
    return sendSuccess(res, { user }, { message: 'Profile updated.' });
  }),
);

router.patch(
  '/change-password',
  requireAuth,
  validate({ body: changePasswordSchema }),
  asyncHandler(async (req, res) => {
    await authService.changeUserPassword(
      req.user!.id,
      req.body.currentPassword,
      req.body.newPassword,
    );
    clearAuthCookies(res);
    return sendSuccess(res, null, { message: 'Password updated. Please sign in again.' });
  }),
);

router.post(
  '/verify-email',
  validate({ body: verifyEmailSchema }),
  asyncHandler(async (req, res) => {
    const user = await authService.verifyEmailToken(req.body.token);
    return sendSuccess(res, { user }, { message: 'Email verified successfully.' });
  }),
);

router.post(
  '/resend-verification',
  requireAuth,
  asyncHandler(async (req, res) => {
    const result = await authService.resendVerificationEmail(req.user!.id);
    return sendSuccess(res, result, {
      message: result.alreadyVerified
        ? 'Your email is already verified.'
        : 'Verification email requested.',
    });
  }),
);

router.post(
  '/forgot-password',
  authLimiter,
  validate({ body: forgotPasswordSchema }),
  asyncHandler(async (req, res) => {
    const result = await authService.requestPasswordReset(req.body.email);
    return sendSuccess(res, result, {
      message: 'If an account matches that email, a password reset link has been sent.',
    });
  }),
);

router.post(
  '/reset-password',
  authLimiter,
  validate({ body: resetPasswordSchema }),
  asyncHandler(async (req, res) => {
    await authService.resetPasswordWithToken(req.body.token, req.body.password);
    return sendSuccess(res, null, { message: 'Password reset successful. You can now sign in.' });
  }),
);

export default router;
