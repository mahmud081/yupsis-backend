// src/services/shopify.ts

import axios from 'axios';
import { env } from '../config/env.js';
import { withRetry } from '../utils/retry.js';

const adminBase = `https://${env.SHOPIFY_SHOP}/admin/api/${env.SHOPIFY_ADMIN_API_VERSION}`;

const client = axios.create({
  baseURL: adminBase,
  timeout: 20_000,
  headers: {
    'X-Shopify-Access-Token': env.SHOPIFY_ACCESS_TOKEN,
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

export type ShopifyProductInput = {
  title: string;
  body_html?: string;
  variants: Array<{
    sku?: string;
    option1?: string;
    option2?: string;
    option3?: string;
    price?: string;
    barcode?: string;
    inventory_management?: 'shopify' | null;
  }>;
  options?: Array<{ name: string }>;
  images?: Array<{ src: string }>;
  tags?: string;
};

// Create product
export async function createShopifyProduct(
  input: ShopifyProductInput
): Promise<any> {
  return withRetry(async () => {
    const { data } = await client.post('/products.json', { product: input });
    return data.product;
  });
}

// Update product
export async function updateShopifyProduct(
  productId: string,
  updates: Partial<ShopifyProductInput>
): Promise<any> {
  return withRetry(async () => {
    const { data } = await client.put(`/products/${productId}.json`, {
      product: { id: productId, ...updates },
    });
    return data.product;
  });
}

// Find or create a custom collection by title
export async function findOrCreateCustomCollectionByTitle(
  title: string
): Promise<any> {
  // Search collections
  const existing = await withRetry(async () => {
    const { data } = await client.get(`/custom_collections.json`, {
      params: { title, limit: 1 },
    });
    return data.custom_collections?.[0];
  });

  if (existing) return existing;

  // Create new collection
  const { data } = await client.post(`/custom_collections.json`, {
    custom_collection: { title },
  });
  return data.custom_collection;
}

// Add product to a collection
export async function createCollect(
  productId: string,
  collectionId: string
): Promise<any> {
  const { data } = await client.post(`/collects.json`, {
    collect: { product_id: productId, collection_id: collectionId },
  });
  return data.collect;
}

// Inventory level update
export async function updateInventoryLevel(
  inventoryItemId: string,
  available: number,
  locationId: string
): Promise<void> {
  await withRetry(async () => {
    await client.post('/inventory_levels/set.json', {
      location_id: locationId,
      inventory_item_id: inventoryItemId,
      available,
    });
  });
}
