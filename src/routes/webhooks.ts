import { Router } from 'express';
import { verifyShopifyWebhook } from '../middleware/shopifyVerify.js';
import { db, schema } from '../db/drizzle.js';
import { eq } from 'drizzle-orm';

export const webhooksRouter = Router();

// Shopify order created → adjust local inventory levels accordingly.
webhooksRouter.post('/shopify/orders/create', verifyShopifyWebhook, async (req, res) => {
  const order = req.body;
  let adjusted = 0;

  // Each line item SKU → find variant → decrement LOCAL available
  for (const li of order.line_items || []) {
    const sku = li.sku;
    const qty = li.quantity || 0;
    if (!sku || !qty) continue;

    const variant = await db.query.variants.findFirst({ where: (v, { eq }) => eq(v.sku, sku) });
    if (!variant) continue;

    const lvl = await db.query.inventoryLevels.findFirst({
      where: (lvl, { eq, and }) => and(eq(lvl.variantId, variant.id), eq(lvl.location, 'LOCAL')),
    });

    if (lvl) {
      await db.update(schema.inventoryLevels).set({ available: Math.max(0, (lvl.available || 0) - qty), updatedAt: new Date() }).where(eq(schema.inventoryLevels.id, lvl.id));
    } else {
      await db.insert(schema.inventoryLevels).values({ variantId: variant.id, location: 'LOCAL', available: 0 });
    }
    adjusted++;
  }

  await db.insert(schema.syncEvents).values({
    type: 'ORDER_WEBHOOK',
    status: 'SUCCESS',
    details: `Adjusted inventory for ${adjusted} line items from Shopify order ${order.id}`,
    payload: { orderId: order.id, adjusted },
  });

  res.status(200).json({ ok: true });
});

// Optional SSAW webhook if available
webhooksRouter.post('/ssactivewear/inventory', async (req, res) => {
  // If SSAW can notify changes, map payload and update inventoryLevels similar to the sync worker.
  await db.insert(schema.syncEvents).values({
    type: 'INVENTORY_SYNC',
    status: 'SUCCESS',
    details: `Received SSAW webhook (payload stored)`,
    payload: req.body,
  });
  res.status(200).json({ ok: true });
});
