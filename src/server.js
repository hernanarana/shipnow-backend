import { assertValidEnv, config } from './config/env.config.js';
import { exitAfterLogging, logger } from './config/logger.js';

process.on('unhandledRejection', (reason) => {
  logger.error(`Promesa rechazada sin manejar: ${reason instanceof Error ? reason.stack : reason}`);
});

process.on('uncaughtException', (err) => {
  logger.fatal(`Excepción no capturada: ${err.stack}`);
  exitAfterLogging(1);
});

const start = async () => {
  try {
    assertValidEnv();
  } catch (err) {
    const msg = `Configuración inválida, la app no arranca: ${err.message}`;
    logger.fatal(msg);
    // fuera de desarrollo el logger no escribe en consola: lo muestro igual para que se vea por que no arranco (ej. docker logs)
    if (!config.isDev) console.error(msg);
    return exitAfterLogging(1);
  }

  const { connectDB } = await import('./config/db.js');
  const { default: app } = await import('./app.js');

  try {
    await connectDB();
  } catch (err) {
    const msg = `No se pudo conectar a MongoDB: ${err.message}`;
    logger.fatal(msg);
    if (!config.isDev) console.error(msg);
    return exitAfterLogging(1);
  }

  app.listen(config.port, () => {
    logger.info(`Servidor ShipNow escuchando en el puerto ${config.port} [${config.nodeEnv}]`);
    logger.debug(`Nivel de log activo: ${config.logLevel}`);
  });
};

start();
