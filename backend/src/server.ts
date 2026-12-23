import 'dotenv/config';
import { createApp } from './app';
import { env } from './config/env';
import { prisma } from './config/prisma';

const app = createApp();

const server = app.listen(env.PORT, () => {
  console.log(`ShopSphere API running on http://localhost:${env.PORT} (${env.NODE_ENV})`);
  console.log(
    `Integrations — Stripe: ${env.stripeConfigured ? 'configured' : 'missing creds'}, Cloudinary: ${env.cloudinaryConfigured ? 'configured' : 'missing creds'}, SMTP: ${env.smtpConfigured ? 'configured' : 'missing creds'}`,
  );
});

async function shutdown(signal: string) {
  console.log(`Received ${signal}, shutting down gracefully...`);
  const timer = setTimeout(() => {
    console.error('Forced shutdown after timeout');
    process.exit(1);
  }, 10_000);
  timer.unref();
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('unhandledRejection', (err) => {
  console.error('[Unhandled Rejection]', err);
});
