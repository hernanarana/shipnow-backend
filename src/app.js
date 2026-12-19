import express from 'express';
import { setupSwagger } from './docs/swagger.js';
import { errorHandler, notFound } from './middlewares/errorHandler.js';
import { requestLogger } from './middlewares/requestLogger.js';
import deliveriesRouter from './routes/deliveries.router.js';
import loggerRouter from './routes/logger.router.js';
import mocksRouter from './routes/mocks.router.js';
import ordersRouter from './routes/orders.router.js';
import productsRouter from './routes/products.router.js';
import usersRouter from './routes/users.router.js';

const app = express();

app.use(requestLogger);
app.use(express.json({ limit: '100kb' }));

app.use('/api/products', productsRouter);
app.use('/api/users', usersRouter);
app.use('/api/orders', ordersRouter);
app.use('/api/deliveries', deliveriesRouter);
app.use('/api/mocks', mocksRouter);
app.use('/api/loggerTest', loggerRouter);

setupSwagger(app);

app.use(notFound);
app.use(errorHandler);

export default app;
