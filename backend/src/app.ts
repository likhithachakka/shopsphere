import 'dotenv/config';
import express from 'express';
import crypto from 'crypto';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import morgan from 'morgan';
import { env } from './config/env';
import { prisma } from './config/prisma';
import { apiLimiter, csrfOriginCheck } from './middleware/security';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { asyncHandler } from './utils/asyncHandler';
import authRoutes from './routes/auth.routes';
import catalogRoutes from './routes/catalog.routes';
import commerceRoutes from './routes/commerce.routes';
import adminOrdersRoutes from './routes/adminOrders.routes';
import * as orderService from './services/order.service';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);

  // Attach correlation request ID for production observability
  app.use((req, res, next) => {
    const incoming = req.headers['x-request-id'];
    const reqId = typeof incoming === 'string' && incoming.length > 0 && incoming.length <= 64
      ? incoming
      : crypto.randomUUID();
    res.setHeader('X-Request-Id', reqId);
    next();
  });

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );

  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || env.corsOrigins.includes(origin) || origin === env.FRONTEND_URL) {
          return callback(null, true);
        }
        return callback(new Error('Not allowed by CORS'));
      },
      credentials: true,
    }),
  );

  // Stripe webhook MUST receive raw body BEFORE express.json()
  app.post(
    '/api/v1/payments/webhook',
    express.raw({ type: 'application/json' }),
    asyncHandler(async (req, res) => {
      const signature = req.headers['stripe-signature'] as string | undefined;
      const result = await orderService.handleStripeWebhook(req.body as Buffer, signature);
      return res.json(result);
    }),
  );

  app.use(compression());
  app.use(cookieParser());
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));

  if (!env.isTest) {
    app.use(morgan(env.isProd ? 'combined' : 'dev'));
  }

  app.use('/api', apiLimiter);
  app.use('/api', csrfOriginCheck);

  // Root service info
  app.get('/', (_req, res) => {
    res.json({
      success: true,
      service: 'ShopSphere API',
      status: 'ok',
      health: '/api/v1/health',
    });
  });

  // Health check
  app.get(
    '/api/v1/health',
    asyncHandler(async (_req, res) => {
      await prisma.$queryRaw`SELECT 1`;
      res.json({
        success: true,
        status: 'ok',
        service: 'shopsphere-api',
        database: 'connected',
        timestamp: new Date().toISOString(),
      });
    }),
  );

  // Domain routes
  app.use('/api/v1/auth', authRoutes);
  app.use('/api/v1', catalogRoutes);
  app.use('/api/v1', commerceRoutes);
  app.use('/api/v1', adminOrdersRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
