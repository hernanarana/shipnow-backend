import compression from 'compression';
import cors from 'cors';
import express from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import swaggerUi from 'swagger-ui-express';
import { env } from './config/env.js';
import { openApiSpec } from './docs/openapi.js';
import { errorHandler, notFoundHandler } from './middlewares/errorHandler.js';
import { requestLogger } from './middlewares/requestLogger.js';
import apiRouter from './routes/index.js';

const app = express();

app.disable('x-powered-by');
app.set('trust proxy', 1);

app.use(requestLogger);

// swagger va antes de helmet porque la CSP le rompe la UI
if (env.ENABLE_SWAGGER) {
  app.get('/api/docs.json', (_req, res) => res.json(openApiSpec));
  app.use(
    '/api/docs',
    swaggerUi.serve,
    swaggerUi.setup(openApiSpec, { customSiteTitle: 'ShipNow API - Docs', swaggerOptions: { persistAuthorization: true } }),
  );
}

app.use(helmet());
app.use(cors({ origin: env.CORS_ORIGIN === '*' ? '*' : env.CORS_ORIGIN.split(',').map((o) => o.trim()) }));
app.use(compression());
app.use(express.json({ limit: env.JSON_BODY_LIMIT }));
app.use(express.urlencoded({ extended: true, limit: env.JSON_BODY_LIMIT }));

if (!env.isTest) {
  app.use(
    '/api',
    rateLimit({
      windowMs: env.RATE_LIMIT_WINDOW_MS,
      limit: env.RATE_LIMIT_MAX,
      standardHeaders: 'draft-8',
      legacyHeaders: false,
      skip: (req) => req.path === '/health',
      handler: (req, res) =>
        res.status(429).json({
          status: 'error',
          error: { code: 'TOO_MANY_REQUESTS', message: 'Demasiadas peticiones, intentá más tarde' },
          path: req.originalUrl,
          timestamp: new Date().toISOString(),
        }),
    }),
  );
}

app.get('/', (_req, res) =>
  res.json({ status: 'success', payload: { name: env.APP_NAME, docs: '/api/docs', health: '/api/health' } }),
);

app.use('/api', apiRouter);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
