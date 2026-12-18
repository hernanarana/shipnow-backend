import app from './app.js';
import { env } from './config/env.js';
import { connectDB, disconnectDB } from './config/db.js';
import { logger } from './utils/logger.js';

process.on('unhandledRejection', (reason) => {
  logger.fatal(`unhandledRejection: ${reason instanceof Error ? reason.stack : reason}`);
});

process.on('uncaughtException', (err) => {
  logger.fatal(`uncaughtException: ${err.stack}`);
  process.exit(1);
});

const start = async () => {
  try {
    await connectDB(env.MONGO_URI);
  } catch (err) {
    logger.fatal(`No se pudo conectar a MongoDB: ${err.message}`);
    process.exit(1);
  }

  const server = app.listen(env.PORT, () => {
    logger.info(`${env.APP_NAME} escuchando en el puerto ${env.PORT} [${env.NODE_ENV}]`);
    if (env.ENABLE_SWAGGER) logger.info(`Swagger disponible en http://localhost:${env.PORT}/api/docs`);
  });

  const shutdown = (signal) => {
    logger.info(`${signal} recibido: cerrando el servidor...`);
    server.close(async () => {
      await disconnectDB();
      logger.info('Servidor detenido');
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10_000).unref();
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
};

start();
