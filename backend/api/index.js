'use strict';

let cachedApp = null;
let initError = null;
let initEnvErrors = null;

try {
  require('dotenv/config');
  const { envInitError } = require('../dist/config/env');
  initEnvErrors = envInitError;
  if (!envInitError) {
    const { createApp } = require('../dist/app');
    cachedApp = createApp();
  }
} catch (err) {
  initError = err instanceof Error ? err.message : String(err);
  console.error('[ShopSphere Vercel Init Error]', err);
}

module.exports = function handler(req, res) {
  if (cachedApp) {
    return cachedApp(req, res);
  }

  const required = ['DATABASE_URL', 'JWT_ACCESS_SECRET', 'JWT_REFRESH_SECRET'];
  const missingEnvVars = required.filter(
    (k) => !process.env[k] || process.env[k].trim().length === 0,
  );

  res.statusCode = 500;
  res.setHeader('Content-Type', 'application/json');
  res.end(
    JSON.stringify({
      success: false,
      code: 'SERVER_INIT_FAILED',
      message: initError || 'Backend environment configuration is incomplete or invalid.',
      missingEnvVars,
      invalidFields: initEnvErrors ? Object.keys(initEnvErrors) : [],
      hint: 'Verify Vercel Project Settings -> Environment Variables (DATABASE_URL with postgresql:// pooler URI, distinct JWT_ACCESS_SECRET & JWT_REFRESH_SECRET >= 16 chars, FRONTEND_URL starting with https://, COOKIE_SECURE=true if COOKIE_SAME_SITE=none) and redeploy.',
    }),
  );
};
