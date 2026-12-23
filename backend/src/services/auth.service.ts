import { prisma } from '../config/prisma';
import {
  generateRandomToken,
  hashPassword,
  hashToken,
  signAccessToken,
  signRefreshToken,
  verifyPassword,
  verifyRefreshToken,
} from '../utils/auth';
import {
  BadRequestError,
  ConflictError,
  NotFoundError,
  UnauthorizedError,
} from '../utils/errors';
import { sendPasswordResetEmail, sendVerificationEmail } from '../emails/mailer';

const PUBLIC_USER_SELECT = {
  id: true,
  email: true,
  firstName: true,
  lastName: true,
  phone: true,
  role: true,
  isEmailVerified: true,
  isActive: true,
  lastLoginAt: true,
  createdAt: true,
};

export async function registerUser(input: {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  phone?: string;
}) {
  const existing = await prisma.user.findUnique({ where: { email: input.email } });
  if (existing) {
    throw ConflictError('An account with this email already exists', 'EMAIL_EXISTS');
  }

  const passwordHash = await hashPassword(input.password);
  const rawVerifyToken = generateRandomToken();
  const verifyTokenHash = hashToken(rawVerifyToken);

  const user = await prisma.user.create({
    data: {
      email: input.email,
      passwordHash,
      firstName: input.firstName,
      lastName: input.lastName,
      phone: input.phone || null,
      emailVerificationToken: verifyTokenHash,
      emailVerificationExpires: new Date(Date.now() + 24 * 60 * 60 * 1000),
      cart: { create: {} },
      wishlist: { create: {} },
    },
    select: PUBLIC_USER_SELECT,
  });

  const accessToken = signAccessToken(user);
  const refreshToken = signRefreshToken(user.id);
  await prisma.user.update({
    where: { id: user.id },
    data: { refreshTokenHash: hashToken(refreshToken), lastLoginAt: new Date() },
  });

  const emailResult = await sendVerificationEmail(user.email, user.firstName, rawVerifyToken);
  return { user, accessToken, refreshToken, emailStatus: emailResult.status };
}

export async function loginUser(input: { email: string; password: string }) {
  const user = await prisma.user.findUnique({ where: { email: input.email } });
  if (!user) {
    throw UnauthorizedError('Invalid email or password', 'INVALID_CREDENTIALS');
  }
  if (!user.isActive) {
    throw UnauthorizedError('This account has been suspended. Contact support.', 'ACCOUNT_SUSPENDED');
  }

  const valid = await verifyPassword(input.password, user.passwordHash);
  if (!valid) {
    throw UnauthorizedError('Invalid email or password', 'INVALID_CREDENTIALS');
  }

  const accessToken = signAccessToken(user);
  const refreshToken = signRefreshToken(user.id);

  const updated = await prisma.user.update({
    where: { id: user.id },
    data: { refreshTokenHash: hashToken(refreshToken), lastLoginAt: new Date() },
    select: PUBLIC_USER_SELECT,
  });

  return { user: updated, accessToken, refreshToken };
}

export async function logoutUser(userId?: string) {
  if (userId) {
    await prisma.user
      .update({ where: { id: userId }, data: { refreshTokenHash: null } })
      .catch(() => {});
  }
}

export async function refreshSession(rawRefreshToken: string | undefined) {
  if (!rawRefreshToken) {
    throw UnauthorizedError('Refresh token missing', 'REFRESH_MISSING');
  }

  let payload;
  try {
    payload = verifyRefreshToken(rawRefreshToken);
  } catch {
    throw UnauthorizedError('Invalid or expired refresh token', 'REFRESH_INVALID');
  }

  const user = await prisma.user.findUnique({ where: { id: payload.sub } });
  if (!user || !user.isActive || !user.refreshTokenHash) {
    throw UnauthorizedError('Session revoked', 'SESSION_REVOKED');
  }

  if (hashToken(rawRefreshToken) !== user.refreshTokenHash) {
    // Possible token reuse: clear stored hash
    await prisma.user.update({ where: { id: user.id }, data: { refreshTokenHash: null } });
    throw UnauthorizedError('Refresh token reused or invalid', 'REFRESH_REUSED');
  }

  const accessToken = signAccessToken(user);
  const newRefreshToken = signRefreshToken(user.id);

  const publicUser = await prisma.user.update({
    where: { id: user.id },
    data: { refreshTokenHash: hashToken(newRefreshToken) },
    select: PUBLIC_USER_SELECT,
  });

  return { user: publicUser, accessToken, refreshToken: newRefreshToken };
}

export async function getUserProfile(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: PUBLIC_USER_SELECT,
  });
  if (!user) throw NotFoundError('User not found');
  return user;
}

export async function updateUserProfile(
  userId: string,
  input: { firstName: string; lastName: string; phone?: string | null },
) {
  return prisma.user.update({
    where: { id: userId },
    data: {
      firstName: input.firstName,
      lastName: input.lastName,
      phone: input.phone ?? null,
    },
    select: PUBLIC_USER_SELECT,
  });
}

export async function changeUserPassword(
  userId: string,
  currentPassword: string,
  newPassword: string,
) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw NotFoundError('User not found');

  const valid = await verifyPassword(currentPassword, user.passwordHash);
  if (!valid) {
    throw BadRequestError('Current password is incorrect', 'INVALID_CURRENT_PASSWORD');
  }

  const passwordHash = await hashPassword(newPassword);
  await prisma.user.update({
    where: { id: userId },
    data: { passwordHash, refreshTokenHash: null },
  });
}

export async function verifyEmailToken(rawToken: string) {
  const tokenHash = hashToken(rawToken);
  const user = await prisma.user.findFirst({
    where: {
      emailVerificationToken: tokenHash,
      emailVerificationExpires: { gt: new Date() },
    },
  });
  if (!user) {
    throw BadRequestError('Verification link is invalid or has expired', 'INVALID_TOKEN');
  }

  return prisma.user.update({
    where: { id: user.id },
    data: {
      isEmailVerified: true,
      emailVerificationToken: null,
      emailVerificationExpires: null,
    },
    select: PUBLIC_USER_SELECT,
  });
}

export async function resendVerificationEmail(userId: string) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw NotFoundError('User not found');
  if (user.isEmailVerified) {
    return { alreadyVerified: true, emailStatus: 'skipped_verified' as const };
  }

  const rawToken = generateRandomToken();
  await prisma.user.update({
    where: { id: user.id },
    data: {
      emailVerificationToken: hashToken(rawToken),
      emailVerificationExpires: new Date(Date.now() + 24 * 60 * 60 * 1000),
    },
  });

  const result = await sendVerificationEmail(user.email, user.firstName, rawToken);
  return { alreadyVerified: false, emailStatus: result.status };
}

export async function requestPasswordReset(email: string) {
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || !user.isActive) {
    // Always return cleanly to avoid user enumeration
    return { requested: true, emailStatus: 'skipped_no_match' as const };
  }

  const rawToken = generateRandomToken();
  await prisma.user.update({
    where: { id: user.id },
    data: {
      passwordResetToken: hashToken(rawToken),
      passwordResetExpires: new Date(Date.now() + 60 * 60 * 1000),
    },
  });

  const result = await sendPasswordResetEmail(user.email, user.firstName, rawToken);
  return { requested: true, emailStatus: result.status };
}

export async function resetPasswordWithToken(rawToken: string, newPassword: string) {
  const tokenHash = hashToken(rawToken);
  const user = await prisma.user.findFirst({
    where: {
      passwordResetToken: tokenHash,
      passwordResetExpires: { gt: new Date() },
    },
  });

  if (!user) {
    throw BadRequestError('Password reset link is invalid or has expired', 'INVALID_TOKEN');
  }

  const passwordHash = await hashPassword(newPassword);
  await prisma.user.update({
    where: { id: user.id },
    data: {
      passwordHash,
      passwordResetToken: null,
      passwordResetExpires: null,
      refreshTokenHash: null,
    },
  });
}
