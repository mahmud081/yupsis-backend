import 'dotenv/config';

function required(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Missing env var: ${name}`);
  return v;
}

export const env = {
  NODE_ENV: process.env.NODE_ENV || 'development',
  PORT: parseInt(process.env.PORT || '8080', 10),
  ADMIN_API_TOKEN: process.env.ADMIN_API_TOKEN || 'changeme-admin-token',

  DATABASE_URL: required('DATABASE_URL'),

  REDIS_HOST: process.env.REDIS_HOST || 'redis',
  REDIS_PORT: parseInt(process.env.REDIS_PORT || '6379', 10),
  REDIS_PASSWORD: process.env.REDIS_PASSWORD || undefined,

  SSAW_BASE_URL: process.env.SSAW_BASE_URL || '',
  SSAW_API_KEY: process.env.SSAW_API_KEY || '',
  SSAW_POLL_INTERVAL_MS: parseInt(process.env.SSAW_POLL_INTERVAL_MS || '300000', 10),

  SSAW_WEBHOOK_SECRET: process.env.SSAW_WEBHOOK_SECRET || '',

  SHOPIFY_SHOP: process.env.SHOPIFY_SHOP || '',
  SHOPIFY_ADMIN_API_VERSION: process.env.SHOPIFY_ADMIN_API_VERSION || '2024-04',
  SHOPIFY_ACCESS_TOKEN: process.env.SHOPIFY_ACCESS_TOKEN || '',

  SHOPIFY_WEBHOOK_SECRET: process.env.SHOPIFY_WEBHOOK_SECRET || '',
  PUBLIC_BASE_URL: process.env.PUBLIC_BASE_URL || 'http://localhost:8080',
};
