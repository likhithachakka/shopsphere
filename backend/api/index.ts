import 'dotenv/config';
import type { IncomingMessage, ServerResponse } from 'http';
import { createApp } from '../src/app';
import { envInitError } from '../src/config/env';

const app = envInitError ? null : createApp();

export default function handler(req: IncomingMessage, res: ServerResponse) {
  if (app) {
    return app(req, res);
  }

  const required = ['DATABASE_URL', 'JWT_ACCESS_SECRET', 'JWT_REFRESH_SECRET'];
  const missingEnvVars = required.filter(
    (k) => !process.env[k] || process.env[k]!.trim().length === 0,
  );

  res.statusCode = 500;
  res.setHeader('Content-Type', 'application/json');
  res.end(
    JSON.stringify({
      success: false,
      code: 'SERVER_INIT_FAILED',
      message: 'Backend environment configuration is incomplete or invalid.',
      missingEnvVars,
      invalidFields: envInitError ? Object.keys(envInitError) : [],
      hint: 'Set the missing/invalid variables in Vercel Project Settings -> Environment Variables and redeploy. Ensure DATABASE_URL uses postgresql:// (Supabase pooler URI), JWT secrets are distinct (>= 16 chars), FRONTEND_URL starts with https://, and COOKIE_SECURE=true when COOKIE_SAME_SITE=none.',
    }),
  );
}
