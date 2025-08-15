import { Router } from 'express';
import { productsRouter } from './products.js';
import { adminRouter } from './admin.js';
import { webhooksRouter } from './webhooks.js';

export const apiRouter = Router();

apiRouter.use('/products', productsRouter);
apiRouter.use('/admin', adminRouter);
apiRouter.use('/webhooks', webhooksRouter);
