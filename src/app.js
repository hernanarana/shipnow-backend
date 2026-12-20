import compression from 'compression';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { config } from './config/env.config.js';
import { setupSwagger } from './docs/swagger.js';
import { errorHandler, notFound } from './middlewares/errorHandler.js';
import { requestLogger } from './middlewares/requestLogger.js';
import deliveriesRouter from './routes/deliveries.router.js';
import healthRouter from './routes/health.router.js';
import loggerRouter from './routes/logger.router.js';
import mocksRouter from './routes/mocks.router.js';
import ordersRouter from './routes/orders.router.js';
import productsRouter from './routes/products.router.js';
import usersRouter from './routes/users.router.js';

// la app se arma con una funcion para poder probarla con distintas opciones en los tests
export const createApp = ({
  internalEndpoints = config.enableInternalEndpoints,
  swagger = config.enableSwagger,
} = {}) => {
  const app = express();
  app.disable('x-powered-by');

  app.use(requestLogger);
  app.use(cors({ origin: config.corsOrigin === '*' ? '*' : config.corsOrigin.split(',').map((o) => o.trim()) }));
  app.use(compression());

  // swagger va antes de helmet porque la politica de seguridad le bloquea los estilos de la UI
  if (swagger) setupSwagger(app, { internalEndpoints });
  app.use(helmet());

  app.use(express.json({ limit: config.jsonBodyLimit }));

  app.use('/api/health', healthRouter);
  app.use('/api/products', productsRouter);
  app.use('/api/users', usersRouter);
  app.use('/api/orders', ordersRouter);
  app.use('/api/deliveries', deliveriesRouter);

  // herramientas internas: en produccion no se montan (responden 404 como cualquier ruta inexistente)
  if (internalEndpoints) {
    app.use('/api/mocks', mocksRouter);
    app.use('/api/loggerTest', loggerRouter);
  }

  app.use(notFound);
  app.use(errorHandler);
  return app;
};

export default createApp();
