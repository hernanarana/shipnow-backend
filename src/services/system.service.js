import { readFileSync } from 'node:fs';
import { env } from '../config/env.js';
import { isDbConnected } from '../config/db.js';
import { logger } from '../utils/logger.js';

const { version } = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8'));

export const systemService = {
  health() {
    const dbUp = isDbConnected();
    return {
      healthy: dbUp,
      report: {
        status: dbUp ? 'ok' : 'degraded',
        service: env.APP_NAME,
        version,
        environment: env.NODE_ENV,
        uptimeSeconds: Math.round(process.uptime()),
        timestamp: new Date().toISOString(),
        database: dbUp ? 'connected' : 'disconnected',
        memoryMB: Math.round(process.memoryUsage().rss / 1024 / 1024),
      },
    };
  },

  loggerTest() {
    const levels = ['debug', 'http', 'info', 'warning', 'error', 'fatal'];
    for (const level of levels) logger.log(level, `loggerTest: mensaje de prueba nivel ${level}`);
    return { levels, activeLevel: env.LOG_LEVEL, environment: env.NODE_ENV };
  },
};
