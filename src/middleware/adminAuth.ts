import type { Request, Response, NextFunction } from 'express';
import { env } from '../config/env.js';

export function adminAuth(req: Request, res: Response, next: NextFunction) {
  const token = req.headers['x-admin-token'];
  if (token === env.ADMIN_API_TOKEN) return next();
  return res.status(401).json({ error: 'Unauthorized' });
}
