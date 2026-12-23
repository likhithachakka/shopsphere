import { describe, it, expect } from 'vitest';

process.env.DATABASE_URL = 'postgresql://test:test@localhost:5432/test';
process.env.JWT_ACCESS_SECRET = 'unit_test_access_secret_at_least_32_chars';
process.env.JWT_REFRESH_SECRET = 'unit_test_refresh_secret_at_least_32_chars';

import {
  hashPassword,
  verifyPassword,
  signAccessToken,
  verifyAccessToken,
  signRefreshToken,
  verifyRefreshToken,
  hashToken,
  generateRandomToken,
} from '../../src/utils/auth';
import { Role } from '@prisma/client';

import { escapeHtml } from '../../src/emails/mailer';

describe('Auth Crypto & JWT Utilities (Unit)', () => {
  it('escapes HTML special characters in email template inputs', () => {
    expect(escapeHtml('<script>alert("xss")</script> & \'test\'')).toBe(
      '&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt; &amp; &#39;test&#39;',
    );
  });
  it('hashes and verifies passwords safely with bcrypt', async () => {
    const hash = await hashPassword('StrongPass123');
    expect(hash).not.toBe('StrongPass123');
    expect(await verifyPassword('StrongPass123', hash)).toBe(true);
    expect(await verifyPassword('WrongPass123', hash)).toBe(false);
  });

  it('signs and verifies access and refresh tokens with correct types', () => {
    const access = signAccessToken({ id: 'u1', email: 'a@b.com', role: Role.CUSTOMER });
    const decoded = verifyAccessToken(access);
    expect(decoded.sub).toBe('u1');
    expect(decoded.role).toBe(Role.CUSTOMER);
    expect(decoded.type).toBe('access');

    const refresh = signRefreshToken('u1');
    expect(verifyRefreshToken(refresh).type).toBe('refresh');
    expect(() => verifyAccessToken(refresh)).toThrow();
  });

  it('produces deterministic SHA-256 hashes for random tokens', () => {
    const raw = generateRandomToken();
    expect(raw.length).toBe(64);
    expect(hashToken(raw)).toBe(hashToken(raw));
    expect(hashToken(raw)).not.toBe(raw);
  });
});
