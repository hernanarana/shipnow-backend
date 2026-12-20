import { isDbConnected } from '../config/db.js';
import { config } from '../config/env.config.js';

// solo datos generales: nada de URIs, versiones de librerias ni variables de entorno
export const healthService = {
  check() {
    const dbUp = isDbConnected();
    return {
      healthy: dbUp,
      report: {
        status: dbUp ? 'ok' : 'degraded',
        environment: config.nodeEnv,
        uptimeSeconds: Math.round(process.uptime()),
        timestamp: new Date().toISOString(),
        database: dbUp ? 'connected' : 'disconnected',
      },
    };
  },
};
