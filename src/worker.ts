import 'dotenv/config';
import { initQueues } from './jobs/queues.js';

// Worker process is just the queues with processors.
initQueues();
console.log('Worker started: queues and processors initialized.');
