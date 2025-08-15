import type { Job } from 'bullmq';
import { db, schema } from '../../db/drizzle.js';
import { eq } from 'drizzle-orm';
import { fetchSSAWInventoryBySkus } from '../../services/ssactivewear.js';

export async function inventorySyncProcessor(job: Job) {
  // 1) Load SKUs from variants
  const variants = await db.select().from(schema.variants);
  const skus = variants.map(v => v.sku).filter(Boolean);

  if (skus.length === 0) return { updated: 0 };

  // 2) Fetch inventory levels from SSActiveWear
  const inventoryBySku = await fetchSSAWInventoryBySkus(skus);

  // 3) Update local inventoryLevels (location = 'SSAW' and 'LOCAL' derived if needed)
  let updated = 0;
  for (const v of variants) {
    const available = inventoryBySku[v.sku] ?? null;
    if (available === null) continue;
    // Upsert SSAW level
    const existing = await db.query.inventoryLevels.findFirst({
      where: (lvl, { eq, and }) => and(eq(lvl.variantId, v.id), eq(lvl.location, 'SSAW')),
    });

    if (existing) {
      await db.update(schema.inventoryLevels).set({ available, updatedAt: new Date() }).where(eq(schema.inventoryLevels.id, existing.id));
    } else {
      await db.insert(schema.inventoryLevels).values({ variantId: v.id, location: 'SSAW', available });
    }
    updated++;
  }

  // 4) Record sync event
  await db.insert(schema.syncEvents).values({
    type: 'INVENTORY_SYNC',
    status: 'SUCCESS',
    details: `Updated ${updated} inventory rows`,
    payload: { count: updated },
  });

  return { updated };
}
