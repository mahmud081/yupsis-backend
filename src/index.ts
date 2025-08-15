import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import { apiRouter } from './routes/index.js';
import { errorHandler } from './middleware/errorHandler.js';
import { env } from './config/env.js';
import { initQueues, setupBullBoard } from './jobs/queues.js';

const app = express();

app.use(helmet());
app.use(cors());
app.use(express.json({ limit: '2mb' }));
app.use(morgan('dev'));

const limiter = rateLimit({ windowMs: 60_000, max: 300 });
app.use(limiter);

app.get('/health', (_req, res) => res.json({ ok: true }));

app.use('/', apiRouter);

// Bull Board UI
// const { bullBoardRouter } = setupBullBoard();
// app.use('/admin/queues', bullBoardRouter);

// Error handling
app.use(errorHandler);

const port = env.PORT;
app.listen(port, () => {
  console.log(`API listening on http://localhost:${port}`);
});

// Initialize queues (including repeatable jobs)
initQueues();
