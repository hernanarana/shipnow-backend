export const healthPaths = {
  '/api/health': {
    get: {
      tags: ['Health'],
      summary: 'Health check',
      description: 'Estado de la API y de la conexión a la base. No expone datos sensibles. Lo usa Docker para saber si el contenedor está sano.',
      responses: {
        200: {
          description: 'La API y la base funcionan',
          content: { 'application/json': { schema: { $ref: '#/components/schemas/Health' } } },
        },
        503: {
          description: 'La API responde pero la base no está conectada',
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/Health' },
              example: { status: 'degraded', environment: 'production', uptimeSeconds: 120, timestamp: '2026-12-20T15:00:00.000Z', database: 'disconnected' },
            },
          },
        },
      },
    },
  },
};
