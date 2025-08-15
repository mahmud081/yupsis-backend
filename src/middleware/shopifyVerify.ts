import type { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';

import { env } from '../config/env.js';

export function verifyShopifyWebhook(req: Request, res: Response, next: NextFunction) {
  const hmac = req.header('X-Shopify-Hmac-Sha256') || req.header('x-shopify-hmac-sha256');
  if (!hmac) return res.status(401).json({ error: 'Missing HMAC' });
  const bodyRaw = JSON.stringify(req.body);
  const digest = crypto
    .createHmac('sha256', env.SHOPIFY_WEBHOOK_SECRET)
    .update(bodyRaw, 'utf8')
    .digest('base64');
  if (digest !== hmac) return res.status(401).json({ error: 'Invalid HMAC' });
  next();
}
