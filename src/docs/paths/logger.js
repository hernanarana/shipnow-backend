import { errorResponse, successResponse } from '../components.js';

export const loggerPaths = {
  '/api/loggerTest': {
    get: {
      tags: ['Logger'],
      summary: 'Probar los niveles de log',
      description:
        '**Herramienta interna de validación, no es una funcionalidad del negocio.** ' +
        'Dispara un log de cada nivel (debug, http, info, warning, error, fatal) para comprobar que aparecen en la consola, ' +
        'en `logs/combined-<fecha>.log` y, solo error y fatal, en `logs/error.log`. ' +
        'En producción debug y http no se registran.',
      responses: {
        200: successResponse({ $ref: '#/components/schemas/LoggerTestResult' }, 'Logs generados'),
        500: errorResponse(['INTERNAL_ERROR']),
      },
    },
  },
};
