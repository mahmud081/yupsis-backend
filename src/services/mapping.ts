// src/services/mapping.ts
import type { SSAWProduct } from './ssactivewear.js';
import type { ShopifyProductInput } from './shopify.js';

// Shared internal product shape used across the app
export type InternalProduct = {
  source?: string;
  sourceProductId?: string;
  title: string;
  description?: string;
  brand?: string;
  category?: string;
  images?: string[];
  variants: Array<{
    sku: string;
    option1?: string | null;
    option2?: string | null;
    option3?: string | null;
    price?: number;
    cost?: number;
    barcode?: string | null;
    available?: number;
  }>;
};

// SSAW → Internal
export function mapSSAWToInternal(p: SSAWProduct): InternalProduct {
  return {
    source: 'SSAW',
    sourceProductId: p.id,
    title: p.title,
    description: p.description || '',
    brand: p.brand || '',
    category: p.category || '',
    images: p.images || [],
    variants: p.variants.map((v) => ({
      sku: v.sku,
      option1: v.size || null,
      option2: v.color || null,
      option3: v.style || null,
      price: v.price ?? 0,
      cost: v.cost ?? 0,
      barcode: v.barcode || null,
      available: v.available ?? 0,
    })),
  };
}

// Internal → Shopify
export function mapInternalToShopify(
  input: InternalProduct
): ShopifyProductInput {
  const variants = input.variants || [];

  const anyHas = (k: 'option1' | 'option2' | 'option3') =>
    variants.some((v) => !!(v as any)[k]);

  const options: Array<{ name: string }> = [];
  if (anyHas('option1')) options.push({ name: 'Size' });
  if (anyHas('option2')) options.push({ name: 'Color' });
  if (anyHas('option3')) options.push({ name: 'Style' });

  // Be defensive: images might be null/unknown from DB jsonb
  const imagesArr = Array.isArray(input.images) ? input.images : [];

  return {
    title: input.title,
    body_html: input.description,
    variants: variants.map((v) => ({
      sku: v.sku,
      option1: v.option1 || undefined,
      option2: v.option2 || undefined,
      option3: v.option3 || undefined,
      price: String(v.price ?? 0),
      barcode: v.barcode || undefined,
      inventory_management: 'shopify',
    })),
    options,
    images: imagesArr.map((src) => ({ src })),
    tags: [input.brand, input.category].filter(Boolean).join(','),
  };
}
