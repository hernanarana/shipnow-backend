import { readFileSync } from 'node:fs';
import swaggerUi from 'swagger-ui-express';
import { config } from '../config/env.config.js';
import { schemas } from './components.js';
import { deliveriesPaths } from './paths/deliveries.js';
import { loggerPaths } from './paths/logger.js';
import { mocksPaths } from './paths/mocks.js';
import { ordersPaths } from './paths/orders.js';
import { productsPaths } from './paths/products.js';
import { usersPaths } from './paths/users.js';

const { version } = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8'));

export const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'ShipNow API',
    version,
    description:
      'API de **ShipNow** para gestionar usuarios, productos, pedidos y entregas de una empresa de envíos.\n\n' +
      '- Las respuestas exitosas vienen como `{ status: "success", payload }` y los listados como `{ status: "success", docs, total, page, limit, totalPages }`.\n' +
      '- Todos los errores tienen el mismo formato (`ErrorResponse`) y un `code` que identifica el problema.\n' +
      '- Esta versión no tiene autenticación: todos los endpoints son públicos.\n' +
      '- Cualquier ruta que no exista responde 404 `ROUTE_NOT_FOUND`.\n' +
      '- Los módulos Mocks y Logger son herramientas para probar el sistema.',
  },
  servers: [{ url: `http://localhost:${config.port}`, description: 'Servidor local' }],
  tags: [
    { name: 'Users', description: 'Usuarios: clientes, repartidores y administradores' },
    { name: 'Products', description: 'Productos que se pueden pedir' },
    { name: 'Orders', description: 'Pedidos y sus cambios de estado' },
    { name: 'Deliveries', description: 'Entregas asociadas a los pedidos' },
    { name: 'Mocks', description: 'Datos simulados y carga de datos de prueba' },
    { name: 'Logger', description: 'Herramienta interna para validar los logs' },
  ],
  paths: { ...usersPaths, ...productsPaths, ...ordersPaths, ...deliveriesPaths, ...mocksPaths, ...loggerPaths },
  components: { schemas },
};

// monta la UI en /api/docs y el JSON en /api/docs.json
export const setupSwagger = (app) => {
  app.get('/api/docs.json', (_req, res) => res.json(openApiSpec));
  app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(openApiSpec, { customSiteTitle: 'ShipNow API - Documentación' }));
};
