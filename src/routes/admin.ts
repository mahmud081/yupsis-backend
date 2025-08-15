import { Router } from 'express';
import { adminAuth } from '../middleware/adminAuth.js';
import { queues } from '../jobs/queues.js';
import { db, schema } from '../db/drizzle.js';
import {
  deployProductToShopify,
  updateShopifyFromLocal,
} from '../sync/syncEngine.js';
import { desc } from 'drizzle-orm';
import { Parser as CsvParser } from 'json2csv';

export const adminRouter = Router();
adminRouter.use(adminAuth);

// Trigger SSAW import (paginated)
adminRouter.post('/import/ssactivewear', async (req, res, next) => {
  try {
    const { page = 1, pageSize = 50 } = req.body || {};
    await queues.productImport.add('importPage', { page, pageSize });
    res.json({ ok: true, enqueued: { page, pageSize } });
  } catch (e) {
    next(e);
  }
});

// One‑click deploy to Shopify
adminRouter.post('/deploy/shopify/:productId', async (req, res, next) => {
  try {
    const id = Number(req.params.productId);
    const result = await deployProductToShopify(id);
    res.json({ ok: true, shopifyProduct: result });
  } catch (e) {
    next(e);
  }
});

// Update Shopify from local product
adminRouter.post('/update/shopify/:productId', async (req, res, next) => {
  try {
    const id = Number(req.params.productId);
    const result = await updateShopifyFromLocal(id);
    res.json({ ok: true, shopifyProduct: result });
  } catch (e) {
    next(e);
  }
});

// Inventory monitor
adminRouter.get('/inventory', async (_req, res, next) => {
  try {
    const rows = await db.select().from(schema.inventoryLevels);
    res.json({ items: rows });
  } catch (e) {
    next(e);
  }
});

// Sync events audit trail
adminRouter.get('/sync-events', async (_req, res, next) => {
  try {
    const rows = await db
      .select()
      .from(schema.syncEvents)
      .orderBy(desc(schema.syncEvents.createdAt))
      .limit(200);
    res.json({ items: rows });
  } catch (e) {
    next(e);
  }
});

// Bulk export products/variants (CSV or JSON)
// Bulk export products/variants (CSV or JSON)
adminRouter.get('/export/products', async (req, res, next) => {
  try {
    const format = (req.query.format || 'json').toString().toLowerCase();

    // 1) Define a single, consistent row type
    type ExportRow = {
      product_id: number;
      title: string;
      brand: string | null;
      category: string | null;
      description: string | null;
      images: string; // stringified JSON array
      variant_id: number | null;
      sku: string | null;
      option1: string | null;
      option2: string | null;
      option3: string | null;
      price: string | null; // keep as string for CSV stability
      cost: string | null;
      barcode: string | null;
    };

    const products = await db.select().from(schema.products);
    const variants = await db.select().from(schema.variants);

    // 2) Build rows with explicit generic on flatMap
    const rows: ExportRow[] = products.flatMap<ExportRow>((p) => {
      const vs = variants.filter((v) => v.productId === p.id);

      // normalize images
      const images = JSON.stringify(Array.isArray(p.images) ? p.images : []);

      if (vs.length === 0) {
        return [
          {
            product_id: p.id,
            title: p.title,
            brand: p.brand,
            category: p.category,
            description: p.description,
            images,
            variant_id: null,
            sku: null,
            option1: null,
            option2: null,
            option3: null,
            price: null,
            cost: null,
            barcode: null,
          },
        ];
      }

      return vs.map<ExportRow>((v) => ({
        product_id: p.id,
        title: p.title,
        brand: p.brand,
        category: p.category,
        description: p.description,
        images,
        variant_id: v.id,
        sku: v.sku,
        option1: v.option1 ?? null,
        option2: v.option2 ?? null,
        option3: v.option3 ?? null,
        // drizzle numeric can be string; normalize both to string|null
        price:
          v.price === null || v.price === undefined
            ? null
            : typeof v.price === 'string'
            ? v.price
            : String(v.price),
        cost:
          v.cost === null || v.cost === undefined
            ? null
            : typeof v.cost === 'string'
            ? v.cost
            : String(v.cost),
        barcode: v.barcode ?? null,
      }));
    });

    if (format === 'csv') {
      // 3) Fixed fields for stable CSV header
      const fields: (keyof ExportRow)[] = [
        'product_id',
        'title',
        'brand',
        'category',
        'description',
        'images',
        'variant_id',
        'sku',
        'option1',
        'option2',
        'option3',
        'price',
        'cost',
        'barcode',
      ];
      const parser = new CsvParser<ExportRow>({ fields });
      const csv = parser.parse(rows);
      res.header('Content-Type', 'text/csv');
      res.attachment('products.csv');
      res.send(csv);
    } else {
      res.json({ items: rows });
    }

    await db.insert(schema.syncEvents).values({
      type: 'EXPORT',
      status: 'SUCCESS',
      details: `Exported ${rows.length} product rows as ${format}`,
      payload: { format, count: rows.length },
    });
  } catch (e) {
    next(e);
  }
});
