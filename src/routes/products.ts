import { Router } from 'express';
import { db, schema } from '../db/drizzle.js';
import { getPagination } from '../utils/pagination.js';
import { eq, and } from 'drizzle-orm';

export const productsRouter = Router();

productsRouter.get('/', async (req, res, next) => {
  try {
    const { limit, offset } = getPagination(req.query);
    const items = await db.select().from(schema.products).limit(limit).offset(offset);
    res.json({ items, limit, offset });
  } catch (e) { next(e); }
});

productsRouter.get('/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const product = await db.query.products.findFirst({ where: (p, { eq }) => eq(p.id, id) });
    if (!product) return res.status(404).json({ error: 'Not found' });
    const variants = await db.select().from(schema.variants).where(eq(schema.variants.productId, id));
    res.json({ product, variants });
  } catch (e) { next(e); }
});
