import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  LOG_LEVEL: z.string().default('info'),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  FRONTEND_URL: z.string().url().default('http://localhost:5173'),
  CORS_ORIGINS: z.string().default('http://localhost:5173'),
  JWT_ACCESS_SECRET: z.string().min(16, 'JWT_ACCESS_SECRET must be at least 16 chars'),
  JWT_REFRESH_SECRET: z.string().min(16, 'JWT_REFRESH_SECRET must be at least 16 chars'),
  JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
  JWT_REFRESH_EXPIRES_IN: z.string().default('7d'),
  COOKIE_SECURE: z
    .string()
    .optional()
    .transform((v) => v === 'true'),
  COOKIE_SAME_SITE: z.enum(['lax', 'strict', 'none']).default('lax'),
  COOKIE_DOMAIN: z.string().optional(),
  STRIPE_SECRET_KEY: z.string().optional().default(''),
  STRIPE_WEBHOOK_SECRET: z.string().optional().default(''),
  CLOUDINARY_CLOUD_NAME: z.string().optional().default(''),
  CLOUDINARY_API_KEY: z.string().optional().default(''),
  CLOUDINARY_API_SECRET: z.string().optional().default(''),
  CLOUDINARY_FOLDER: z.string().default('shopsphere/products'),
  SMTP_HOST: z.string().optional().default(''),
  SMTP_PORT: z.coerce.number().int().positive().default(587),
  SMTP_SECURE: z
    .string()
    .optional()
    .transform((v) => v === 'true'),
  SMTP_USER: z.string().optional().default(''),
  SMTP_PASS: z.string().optional().default(''),
  SMTP_FROM: z.string().default('ShopSphere <no-reply@shopsphere.dev>'),
}).superRefine((data, ctx) => {
  if (data.JWT_ACCESS_SECRET === data.JWT_REFRESH_SECRET) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['JWT_REFRESH_SECRET'],
      message: 'JWT_REFRESH_SECRET must be distinct from JWT_ACCESS_SECRET',
    });
  }
  if (data.NODE_ENV === 'production' && data.COOKIE_SAME_SITE === 'none' && !data.COOKIE_SECURE) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['COOKIE_SECURE'],
      message: 'COOKIE_SECURE must be true when COOKIE_SAME_SITE=none in production',
    });
  }
});

const parsed = envSchema.safeParse(process.env);
const isVercel = Boolean(process.env.VERCEL);

export const envInitError: Record<string, string[] | undefined> | null = parsed.success
  ? null
  : parsed.error.flatten().fieldErrors;

if (!parsed.success) {
  console.error('Invalid environment configuration:', envInitError);
  if (!isVercel) {
    throw new Error('Invalid environment variables');
  }
}

const data = parsed.success
  ? parsed.data
  : {
      NODE_ENV: 'production' as const,
      PORT: 4000,
      LOG_LEVEL: 'info',
      DATABASE_URL: process.env.DATABASE_URL || '',
      FRONTEND_URL: 'http://localhost:5173',
      CORS_ORIGINS: 'http://localhost:5173',
      JWT_ACCESS_SECRET: '',
      JWT_REFRESH_SECRET: '',
      JWT_ACCESS_EXPIRES_IN: '15m',
      JWT_REFRESH_EXPIRES_IN: '7d',
      COOKIE_SECURE: true,
      COOKIE_SAME_SITE: 'none' as const,
      COOKIE_DOMAIN: undefined,
      STRIPE_SECRET_KEY: '',
      STRIPE_WEBHOOK_SECRET: '',
      CLOUDINARY_CLOUD_NAME: '',
      CLOUDINARY_API_KEY: '',
      CLOUDINARY_API_SECRET: '',
      CLOUDINARY_FOLDER: 'shopsphere/products',
      SMTP_HOST: '',
      SMTP_PORT: 587,
      SMTP_SECURE: false,
      SMTP_USER: '',
      SMTP_PASS: '',
      SMTP_FROM: 'ShopSphere <no-reply@shopsphere.dev>',
    };

export const env = {
  ...data,
  corsOrigins: data.CORS_ORIGINS.split(',')
    .map((o) => o.trim())
    .filter(Boolean),
  isProd: data.NODE_ENV === 'production',
  isTest: data.NODE_ENV === 'test',
  stripeConfigured: Boolean(data.STRIPE_SECRET_KEY),
  stripeWebhookConfigured: Boolean(data.STRIPE_WEBHOOK_SECRET),
  cloudinaryConfigured: Boolean(
    data.CLOUDINARY_CLOUD_NAME && data.CLOUDINARY_API_KEY && data.CLOUDINARY_API_SECRET,
  ),
  smtpConfigured: Boolean(data.SMTP_HOST && data.SMTP_USER && data.SMTP_PASS),
};
