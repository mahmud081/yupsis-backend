// src/sync/syncEngine.ts
import { db, schema } from '../db/drizzle.js';
import { eq, and } from 'drizzle-orm';
import { mapInternalToShopify } from '../services/mapping.js';
import {
  createShopifyProduct,
  updateShopifyProduct,
  findOrCreateCustomCollectionByTitle,
  createCollect,
} from '../services/shopify.js';

export async function deployProductToShopify(productId: number) {
  const product = await db.query.products.findFirst({
    where: (p, { eq }) => eq(p.id, productId),
  });
  if (!product) throw new Error('Product not found');

  const variants = await db
    .select()
    .from(schema.variants)
    .where(eq(schema.variants.productId, product.id));

  const mapped = {
    source: 'SSAW',
    sourceProductId: product.sourceProductId ?? undefined,
    title: product.title,
    description: product.description ?? '',
    brand: product.brand ?? '',
    category: product.category ?? '',
    images: (product.images as string[]) || [],
    variants: variants.map((v) => ({
      sku: v.sku,
      option1: v.option1,
      option2: v.option2,
      option3: v.option3,
      price: Number(v.price ?? 0),
      cost: Number(v.cost ?? 0),
      barcode: v.barcode ?? undefined,
      available: 0,
    })),
  };

  // Create product on Shopify
  const shopifyInput = mapInternalToShopify(mapped);
  const sp = await createShopifyProduct(shopifyInput);

  // Ensure channel
  let channel = await db.query.channels.findFirst({
    where: (c, { eq }) => eq(c.code, 'shopify'),
  });
  if (!channel) {
    const [ch] = await db
      .insert(schema.channels)
      .values({ code: 'shopify', name: 'Shopify' })
      .returning();
    channel = ch;
  }

  // Map product
  await db.insert(schema.channelProducts).values({
    channelId: channel.id,
    productId: product.id,
    externalProductId: String(sp.id),
    status: sp.status || 'active',
  });

  // Map variants -> store external variant id + inventory_item_id
  const bySku: Record<string, any> = {};
  for (const sv of sp.variants || []) if (sv.sku) bySku[sv.sku] = sv;

  for (const v of variants) {
    const sv = bySku[v.sku];
    if (!sv) continue;
    await db.insert(schema.channelVariants).values({
      channelId: channel.id,
      variantId: v.id,
      externalVariantId: String(sv.id),
      inventoryItemId: String(sv.inventory_item_id),
    });
  }

  // Collections (brand & category) + tags
  if (product.brand) {
    const coll = await findOrCreateCustomCollectionByTitle(product.brand);
    await createCollect(String(sp.id), String(coll.id));
  }
  if (product.category && product.category !== product.brand) {
    const coll = await findOrCreateCustomCollectionByTitle(product.category);
    await createCollect(String(sp.id), String(coll.id));
  }

  await db.insert(schema.syncEvents).values({
    type: 'DEPLOY',
    status: 'SUCCESS',
    details: `Deployed product ${product.id} to Shopify product ${sp.id}`,
    payload: { productId: product.id, shopifyId: sp.id },
  });

  return sp;
}

export async function updateShopifyFromLocal(productId: number) {
  // Load local
  const product = await db.query.products.findFirst({
    where: (p, { eq }) => eq(p.id, productId),
  });
  if (!product) throw new Error('Product not found');
  const variants = await db
    .select()
    .from(schema.variants)
    .where(eq(schema.variants.productId, product.id));

  // Find channel product
  const shopifyChannel = await db.query.channels.findFirst({
    where: (c, { eq }) => eq(c.code, 'shopify'),
  });
  if (!shopifyChannel) throw new Error('Shopify channel not found');

  const chProd = await db.query.channelProducts.findFirst({
    where: (cp, { and, eq }) =>
      and(eq(cp.channelId, shopifyChannel.id), eq(cp.productId, product.id)),
  });
  if (!chProd?.externalProductId)
    throw new Error('Product not yet deployed to Shopify');

  // Map local variant -> external variant id
  const mappings = await db
    .select()
    .from(schema.channelVariants)
    .where(eq(schema.channelVariants.channelId, shopifyChannel.id));
  const externalIdBySku: Record<string, string> = {};
  for (const m of mappings) {
    const v = variants.find((x) => x.id === m.variantId);
    if (v?.sku && m.externalVariantId)
      externalIdBySku[v.sku] = m.externalVariantId;
  }

  // Prepare update payload
  const updateInput = {
    title: product.title,
    body_html: product.description || undefined,
    images: (product.images as string[] | null)?.map((src) => ({ src })),
    variants: variants
      .map((v) => ({
        id: externalIdBySku[v.sku], // existing Shopify variant id
        price: String(v.price || 0),
        // Option names are configured at create; generally avoid changing them in update
      }))
      .filter((v) => !!v.id),
  };

  const updated = await updateShopifyProduct(
    chProd.externalProductId,
    updateInput
  );

  await db.insert(schema.syncEvents).values({
    type: 'UPDATE',
    status: 'SUCCESS',
    details: `Updated Shopify product ${chProd.externalProductId} from local product ${product.id}`,
    payload: { productId: product.id, shopifyId: chProd.externalProductId },
  });

  return updated;
}
