# Yupsis Multi-Channel E‑commerce Backend (Express + Docker)

This repo implements the backend for a multi‑channel e‑commerce hub integrating **SSActiveWear** (sourcing) and **Shopify** (sales channel). It covers product import, transformation, unified catalog, deployment to Shopify, and near real‑time inventory sync via background jobs and webhooks.

## Stack

- **Express.js** API (TypeScript)
- **PostgreSQL** via **Drizzle ORM**
- **BullMQ** with **Redis** for background jobs
- **Shopify Admin API** + webhooks
- **(Pluggable)** SSActiveWear integration (poll inventory; import products)
- **Docker Compose** to run everything locally

## Quick Start

```bash
cp .env.example .env
# Fill values for SHOPIFY_* and SSAW_* and PUBLIC_BASE_URL
docker compose up --build
```

- API: `http://localhost:8080`
- Bull Board (jobs): `http://localhost:8080/admin/queues`
- Webhook endpoints:
  - `POST /webhooks/shopify/orders/create`
  - `POST /webhooks/shopify/products/update`
  - (Optional) `POST /webhooks/ssactivewear/inventory`

> For local development, use a tunnel (e.g., ngrok) and set `PUBLIC_BASE_URL` to the public URL so Shopify can post webhooks.

## Key Requirements Mapped

- Product import from SSActiveWear → `POST /admin/import/ssactivewear` (enqueues job) → `jobs/productImport.ts`
- Data transformation/mapping → `services/mapping.ts`
- Unified catalog + variants → `db/schema.ts` tables: `products`, `variants`, `channels`, `channelProducts`, `inventoryLevels`
- One‑click deploy to Shopify → `POST /admin/deploy/shopify/:productId`
- Real‑time inventory sync →
  - Polling (BullMQ repeatable job) `jobs/inventorySync.ts`
  - Shopify order webhook → `routes/webhooks.ts` (adjust local levels)
- Audit trail → `syncEvents` table with status + payload snapshot
- Error handling & retries → centralized error middleware + exponential retry util
- Rate limits → basic per‑route limiter; BullMQ for backpressure

## Scripts

- `npm run dev` – start API with watch
- `npm run worker` – start queue workers
- `npm run migrate:push` – push schema to DB
- `npm run db:studio` – open Drizzle Studio
