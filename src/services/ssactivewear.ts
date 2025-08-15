// src/services/ssactivewear.ts
import axios from 'axios';
import { env } from '../config/env.js';
import { withRetry } from '../utils/retry.js';

// Toggle mock
const MOCK = process.env.SSAW_MOCK === '1';

// --- Types used by the rest of the app (unchanged)
export type SSAWProduct = {
  id: string;
  title: string;
  description?: string;
  brand?: string;
  category?: string;
  variants: Array<{
    sku: string;
    size?: string;
    color?: string;
    style?: string;
    price?: number;
    cost?: number;
    barcode?: string;
    available?: number;
  }>;
  images?: string[];
};

// Real client (kept for when MOCK=0)
const client = axios.create({
  baseURL: env.SSAW_BASE_URL,
  timeout: 20_000,
  headers: {
    Authorization: `Bearer ${env.SSAW_API_KEY}`,
    Accept: 'application/json',
  },
});

export async function fetchSSAWCatalog(
  page = 1,
  pageSize = 100
): Promise<{ products: SSAWProduct[]; hasMore: boolean }> {
  if (MOCK) {
    // Example static data; feel free to expand
    const products: SSAWProduct[] = [
      {
        id: `MOCK-${page}-001`,
        title: 'Mock Tee Classic',
        description: 'Soft cotton tee',
        brand: 'MockBrand',
        category: 'T-Shirts',
        images: ['https://picsum.photos/seed/mocktee/800/800'],
        variants: [
          {
            sku: 'MTEE-BLK-S',
            size: 'S',
            color: 'Black',
            style: 'Classic',
            price: 14.99,
            cost: 8.5,
            barcode: '111111',
            available: 25,
          },
          {
            sku: 'MTEE-BLK-M',
            size: 'M',
            color: 'Black',
            style: 'Classic',
            price: 14.99,
            cost: 8.5,
            barcode: '111112',
            available: 30,
          },
        ],
      },
      {
        id: `MOCK-${page}-002`,
        title: 'Mock Hoodie Zip',
        description: 'Cozy zip hoodie',
        brand: 'MockBrand',
        category: 'Hoodies',
        images: ['https://picsum.photos/seed/mockhoodie/800/800'],
        variants: [
          {
            sku: 'MHD-ZIP-GRY-M',
            size: 'M',
            color: 'Grey',
            style: 'Zip',
            price: 39.99,
            cost: 22,
            barcode: '222221',
            available: 10,
          },
        ],
      },
    ];
    return { products, hasMore: page < 2 && pageSize > 0 }; // pretend 2 pages max
  }

  // Real call
  return withRetry(async () => {
    const { data } = await client.get('/catalog', {
      params: { page, pageSize },
    });
    return data;
  });
}

export async function fetchSSAWInventoryBySkus(
  skus: string[]
): Promise<Record<string, number>> {
  if (MOCK) {
    // Return stable but varied stock per SKU
    const out: Record<string, number> = {};
    for (const sku of skus) out[sku] = (sku.length * 7) % 50; // deterministic mock
    return out;
  }

  // Real call
  return withRetry(async () => {
    const { data } = await client.post('/inventory/by-skus', { skus });
    return data; // { [sku]: available }
  });
}
