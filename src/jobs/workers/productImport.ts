import type { Job } from 'bullmq';
import { db, schema } from '../../db/drizzle.js';
import { fetchSSAWCatalog } from '../../services/ssactivewear.js';
import { mapSSAWToInternal } from '../../services/mapping.js';

export async function productImportProcessor(job: Job<{ page?: number; pageSize?: number }>) {
  const page = job.data?.page ?? 1;
  const pageSize = job.data?.pageSize ?? 50;

  const { products, hasMore } = await fetchSSAWCatalog(page, pageSize);

  let inserted = 0;
  for (const raw of products) {
    const mapped = mapSSAWToInternal(raw);

    const [p] = await db.insert(schema.products).values({
      source: 'SSAW',
      sourceProductId: mapped.sourceProductId,
      title: mapped.title,
      description: mapped.description,
      brand: mapped.brand,
      category: mapped.category,
      images: mapped.images ?? [],
    }).returning();

    for (const v of mapped.variants) {
      const [variant] = await db.insert(schema.variants).values({
        productId: p.id,
        sku: v.sku,
        option1: v.option1 ?? undefined,
        option2: v.option2 ?? undefined,
        option3: v.option3 ?? undefined,
        price: String(v.price ?? 0),
        cost: String(v.cost ?? 0),
        barcode: v.barcode ?? undefined,
      }).returning();

      // Initialize inventory levels
      await db.insert(schema.inventoryLevels).values({
        variantId: variant.id,
        location: 'SSAW',
        available: v.available ?? 0,
      });
    }
    inserted++;
  }

  await db.insert(schema.syncEvents).values({
    type: 'IMPORT',
    status: 'SUCCESS',
    details: `Imported ${inserted} products from SSAW (page ${page})`,
    payload: { page, pageSize, inserted, hasMore },
  });

  // If there are more pages, chain next job
  if (hasMore) {
    return { next: { page: page + 1, pageSize } };
  }

  return { inserted, hasMore };
}
