import { readFileSync } from 'node:fs';
import swaggerUi from 'swagger-ui-express';
import { config } from '../config/env.config.js';
import { schemas } from './components.js';
import { deliveriesPaths } from './paths/deliveries.js';
import { healthPaths } from './paths/health.js';
import { loggerPaths } from './paths/logger.js';
import { mocksPaths } from './paths/mocks.js';
import { ordersPaths } from './paths/orders.js';
import { productsPaths } from './paths/products.js';
import { usersPaths } from './paths/users.js';

const { version } = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8'));

// arma la especificacion; sin los endpoints internos cuando estan apagados (produccion)
export const buildOpenApiSpec = ({ internalEndpoints = config.enableInternalEndpoints } = {}) => ({
  openapi: '3.0.3',
  info: {
    title: 'ShipNow API',
    version,
    description:
      'API de **ShipNow** para gestionar usuarios, productos, envíos (pedidos) y entregas de una empresa de envíos, con seguimiento por código.\n\n' +
      '- Las respuestas exitosas vienen como `{ status: "success", payload }` y los listados como `{ status: "success", docs, total, page, limit, totalPages }`.\n' +
      '- Todos los errores tienen el mismo formato (`Error`) y un `code` que identifica el problema.\n' +
      '- Esta versión no tiene autenticación: todos los endpoints son públicos.\n' +
      '- Cualquier ruta que no exista responde 404 `ROUTE_NOT_FOUND`.\n' +
      '- Los módulos Mocks y Logger son herramientas internas para probar el sistema; en producción están apagados (`ENABLE_INTERNAL_ENDPOINTS`).',
  },
  servers: [{ url: config.publicUrl, description: config.isProd ? 'Servidor' : 'Servidor local' }],
  tags: [
    { name: 'Users', description: 'Usuarios: clientes, repartidores y administradores' },
    { name: 'Products', description: 'Productos que se pueden pedir' },
    { name: 'Envíos', description: 'Envíos (pedidos): alta, consulta, edición, baja, cambios de estado y seguimiento por código' },
    { name: 'Deliveries', description: 'Entregas asociadas a los pedidos' },
    { name: 'Health', description: 'Estado de la API' },
    ...(internalEndpoints
      ? [
          { name: 'Mocks', description: 'Datos simulados y carga de datos de prueba (herramienta interna)' },
          { name: 'Logger', description: 'Herramienta interna para validar los logs' },
        ]
      : []),
  ],
  paths: {
    ...healthPaths,
    ...usersPaths,
    ...productsPaths,
    ...ordersPaths,
    ...deliveriesPaths,
    ...(internalEndpoints ? { ...mocksPaths, ...loggerPaths } : {}),
  },
  components: { schemas },
});

// monta la UI en /api/docs y el JSON en /api/docs.json
export const setupSwagger = (app, options) => {
  const spec = buildOpenApiSpec(options);
  app.get('/api/docs.json', (_req, res) => res.json(spec));
  app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(spec, { customSiteTitle: 'ShipNow API - Documentación' }));
};
