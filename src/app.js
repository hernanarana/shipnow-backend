import express from 'express';
import { errorHandler, notFound } from './middlewares/errorHandler.js';
import productsRouter from './routes/products.router.js';
import usersRouter from './routes/users.router.js';

const app = express();

app.use(express.json({ limit: '100kb' }));

app.use('/api/products', productsRouter);
app.use('/api/users', usersRouter);

app.use(notFound);
app.use(errorHandler);

export default app;
