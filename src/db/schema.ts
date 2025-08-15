import {
  pgTable,
  serial,
  text,
  timestamp,
  integer,
  boolean,
  numeric,
  jsonb,
  varchar,
  index,
} from 'drizzle-orm/pg-core';

export const products = pgTable('products', {
  id: serial('id').primaryKey(),
  source: varchar('source', { length: 50 }).notNull(), // 'SSAW', 'MANUAL'
  sourceProductId: varchar('source_product_id', { length: 100 }),
  title: text('title').notNull(),
  description: text('description'),
  brand: varchar('brand', { length: 120 }),
  category: varchar('category', { length: 120 }),
  images: jsonb('images').$type<string[]>(),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const variants = pgTable(
  'variants',
  {
    id: serial('id').primaryKey(),
    productId: integer('product_id')
      .references(() => products.id)
      .notNull(),
    sku: varchar('sku', { length: 120 }).notNull(),
    option1: varchar('option1', { length: 120 }), // size
    option2: varchar('option2', { length: 120 }), // color
    option3: varchar('option3', { length: 120 }), // style
    price: numeric('price', { precision: 10, scale: 2 }).default('0'),
    cost: numeric('cost', { precision: 10, scale: 2 }).default('0'),
    barcode: varchar('barcode', { length: 120 }),
    createdAt: timestamp('created_at').defaultNow(),
    updatedAt: timestamp('updated_at').defaultNow(),
  },
  (t) => ({
    skuIdx: index('variants_sku_idx').on(t.sku),
  })
);

export const channels = pgTable('channels', {
  id: serial('id').primaryKey(),
  code: varchar('code', { length: 50 }).notNull(), // 'shopify'
  name: varchar('name', { length: 120 }).notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

export const channelProducts = pgTable('channel_products', {
  id: serial('id').primaryKey(),
  channelId: integer('channel_id')
    .references(() => channels.id)
    .notNull(),
  productId: integer('product_id')
    .references(() => products.id)
    .notNull(),
  externalProductId: varchar('external_product_id', { length: 120 }), // e.g., shopify product id
  status: varchar('status', { length: 50 }).default('draft'), // 'draft' | 'active' | 'archived'
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

// --- Map internal variant -> channel (Shopify) variant + inventory item ids
export const channelVariants = pgTable(
  'channel_variants',
  {
    id: serial('id').primaryKey(),
    channelId: integer('channel_id')
      .references(() => channels.id)
      .notNull(),
    variantId: integer('variant_id')
      .references(() => variants.id)
      .notNull(),
    externalVariantId: varchar('external_variant_id', { length: 120 }), // Shopify variant id
    inventoryItemId: varchar('inventory_item_id', { length: 120 }), // Shopify inventory_item_id
    createdAt: timestamp('created_at').defaultNow(),
  },
  (t) => ({
    channelVariantIdx: index('channel_variants_channel_variant_idx').on(
      t.channelId,
      t.variantId
    ),
  })
);

// --- Simple key/value store (used to cache Shopify default location id, etc.)
export const settings = pgTable('settings', {
  id: serial('id').primaryKey(),
  key: varchar('key', { length: 120 }).notNull(),
  value: text('value').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

export const inventoryLevels = pgTable(
  'inventory_levels',
  {
    id: serial('id').primaryKey(),
    variantId: integer('variant_id')
      .references(() => variants.id)
      .notNull(),
    location: varchar('location', { length: 50 }).notNull(), // 'LOCAL' | 'SSAW' | 'SHOPIFY'
    available: integer('available').default(0),
    updatedAt: timestamp('updated_at').defaultNow(),
  },
  (t) => ({
    variantLocationIdx: index('inventory_variant_location_idx').on(
      t.variantId,
      t.location
    ),
  })
);

export const syncEvents = pgTable('sync_events', {
  id: serial('id').primaryKey(),
  type: varchar('type', { length: 120 }).notNull(), // 'IMPORT', 'DEPLOY', 'INVENTORY_SYNC', 'ORDER_WEBHOOK'
  status: varchar('status', { length: 50 }).notNull(), // 'SUCCESS' | 'FAILED' | 'PENDING'
  details: text('details'),
  payload: jsonb('payload'),
  createdAt: timestamp('created_at').defaultNow(),
});
