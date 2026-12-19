import { MOCKS, USER_ROLES } from '../../constants/index.js';
import { errorResponse, jsonBody, qtyParam } from '../components.js';

const ref = (n) => ({ $ref: `#/components/schemas/${n}` });
const arrayOf = (name, description) => ({
  description,
  content: { 'application/json': { schema: { type: 'array', items: ref(name) } } },
});

const badQty = errorResponse(
  ['INVALID_MOCK_QUANTITY'],
  `qty negativo, 0, decimal, no numérico o mayor a ${MOCKS.MAX_QTY} (en details vienen el mínimo y el máximo)`,
);

export const mocksPaths = {
  '/api/mocks/users': {
    get: {
      tags: ['Mocks'],
      summary: 'Usuarios simulados (no se guardan)',
      description: 'Devuelve un array de usuarios con la misma forma que el modelo. Sin `role`, salen clientes y algún admin.',
      parameters: [qtyParam, { name: 'role', in: 'query', description: 'Forzar un rol', schema: { type: 'string', enum: Object.values(USER_ROLES) } }],
      responses: {
        200: arrayOf('User', 'Usuarios generados'),
        400: errorResponse(['INVALID_MOCK_QUANTITY', 'VALIDATION_ERROR'], 'Cantidad inválida o rol inexistente'),
      },
    },
  },
  '/api/mocks/couriers': {
    get: {
      tags: ['Mocks'],
      summary: 'Repartidores simulados (no se guardan)',
      parameters: [qtyParam],
      responses: { 200: arrayOf('User', `Usuarios con rol "${USER_ROLES.COURIER}"`), 400: badQty },
    },
  },
  '/api/mocks/orders': {
    get: {
      tags: ['Mocks'],
      summary: 'Pedidos simulados (no se guardan)',
      description: 'Pedidos con estado, prioridad, items y total calculado.',
      parameters: [qtyParam],
      responses: { 200: arrayOf('Order', 'Pedidos generados'), 400: badQty },
    },
  },
  '/api/mocks/dataset': {
    get: {
      tags: ['Mocks'],
      summary: 'Set completo y relacionado (no se guarda)',
      description:
        'Clientes, repartidores, pedidos y sus entregas, con las relaciones armadas: cada pedido es de un cliente, ' +
        'cada entrega es de un pedido y su estado acompaña al del pedido; las no pendientes tienen un repartidor.',
      parameters: [qtyParam],
      responses: {
        200: { description: 'Dataset generado', content: { 'application/json': { schema: ref('MockDataset') } } },
        400: badQty,
      },
    },
  },
  '/api/mocks/seed': {
    post: {
      tags: ['Mocks'],
      summary: 'Insertar datos de prueba en MongoDB',
      description:
        '`type` y `qty` se pueden mandar en el body o como query (`?type=users&qty=10`).\n\n' +
        '- `users`: usuarios (clientes y algún admin)\n' +
        '- `couriers`: repartidores\n' +
        '- `orders`: pedidos con su entrega, usando los usuarios y repartidores que ya están en la base\n' +
        '- `all`: clientes, repartidores, pedidos y entregas relacionados\n\n' +
        `Los usuarios generados tienen la contraseña \`${MOCKS.PASSWORD}\`.`,
      parameters: [
        { ...qtyParam, description: `${qtyParam.description}. También puede ir en el body` },
        { name: 'type', in: 'query', description: 'También puede ir en el body', schema: { type: 'string', enum: ['users', 'couriers', 'orders', 'all'] } },
      ],
      requestBody: { ...jsonBody(ref('SeedInput'), { type: 'users', qty: 10 }), required: false },
      responses: {
        201: { description: 'Datos insertados', content: { 'application/json': { schema: ref('SeedResult'), example: { insertados: 10, coleccion: 'users' } } } },
        400: errorResponse(
          ['INVALID_MOCK_QUANTITY', 'INVALID_MOCK_TYPE', 'MOCK_MISSING_DEPENDENCIES', 'INVALID_JSON'],
          'Cantidad inválida, tipo inexistente, o se piden pedidos sin usuarios/repartidores cargados',
        ),
        500: errorResponse(['MOCK_INSERT_FAILED', 'INTERNAL_ERROR'], 'MongoDB falló al guardar (en details viene la colección y la causa)'),
        503: errorResponse(['DATABASE_UNAVAILABLE'], 'No hay conexión con MongoDB al buscar usuarios para los pedidos'),
      },
    },
  },
};
