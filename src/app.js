import express from 'express';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { authRouter } from './routes/auth.js';
import { createHealthRouter } from './routes/health.js';
import { ordersRouter } from './routes/orders.js';
import { productsRouter } from './routes/products.js';

/**
 * Creates and configures the Express application instance.
 * @param {{ appEnv?: string, appVersion?: string }} [options]
 */
export function createApp(options = {}) {
  const app = express();

  app.use(express.json());

  app.use(createHealthRouter(options));
  app.use('/api/auth', authRouter);
  app.use('/api/products', productsRouter);
  app.use('/api/orders', ordersRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
