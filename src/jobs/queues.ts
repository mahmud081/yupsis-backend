import { Queue, Worker /*, QueueEvents*/ } from 'bullmq';
import { env } from '../config/env.js';
import { inventorySyncProcessor } from './workers/inventorySync.js';
import { productImportProcessor } from './workers/productImport.js';
import { ExpressAdapter } from '@bull-board/express';
import { createBullBoard } from '@bull-board/api';
import { BullMQAdapter } from '@bull-board/api/bullMQAdapter';

const connection = {
  host: env.REDIS_HOST,
  port: env.REDIS_PORT,
  password: env.REDIS_PASSWORD,
};

export const queues = {
  inventorySync: new Queue('inventorySync', { connection }),
  productImport: new Queue('productImport', { connection }),
};

export function setupBullBoard() {
  const serverAdapter = new ExpressAdapter();
  serverAdapter.setBasePath('/admin/queues');
  createBullBoard({
    queues: [
      new BullMQAdapter(queues.inventorySync),
      new BullMQAdapter(queues.productImport),
    ],
    serverAdapter,
  });
  return { bullBoardRouter: serverAdapter.getRouter() };
}

export function initQueues() {
  // Workers (no QueueScheduler required in BullMQ >= 2)
  const inventoryWorker = new Worker('inventorySync', inventorySyncProcessor, {
    connection,
    // Optional tuning:
    // concurrency: 5,
  });

  const importWorker = new Worker('productImport', productImportProcessor, {
    connection,
  });

  // Basic error logging
  inventoryWorker.on('failed', (job, err) => {
    console.error(`[inventorySync] Job ${job?.id} failed:`, err);
  });
  importWorker.on('failed', (job, err) => {
    console.error(`[productImport] Job ${job?.id} failed:`, err);
  });

  // Repeatable job for inventory polling (BullMQ v2+ schedules this without a scheduler)
  queues.inventorySync.add(
    'poll',
    {},
    {
      jobId: 'inventory-poll', // prevents duplicates on restart
      repeat: { every: env.SSAW_POLL_INTERVAL_MS },
      removeOnComplete: true,
      removeOnFail: 100,
    }
  );
}
