import { config } from '../config/env.config.js';
import { logger } from '../config/logger.js';

const LEVELS = ['debug', 'http', 'info', 'warning', 'error', 'fatal'];

// herramienta interna: dispara un log de cada nivel para revisar la configuracion
export const loggerService = {
  test() {
    logger.debug('loggerTest: mensaje de debug (solo se ve en desarrollo)');
    logger.http('loggerTest: mensaje http');
    logger.info('loggerTest: mensaje informativo');
    logger.warning('loggerTest: advertencia de prueba');
    logger.error('loggerTest: error de prueba (va a error.log)');
    logger.fatal('loggerTest: falla crítica de prueba (va a error.log)');
    return {
      levels: LEVELS,
      activeLevel: config.logLevel,
      environment: config.nodeEnv,
      files: { errors: `${config.logDir}/error.log`, all: `${config.logDir}/combined-AAAA-MM-DD.log` },
    };
  },
};
