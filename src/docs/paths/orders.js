import { DELIVERY_STATUS, ORDER_PRIORITY, ORDER_STATUS } from '../../constants/index.js';
import { errorResponse, idParam, jsonBody, paginatedResponse, paginationParams, serverErrors, successResponse } from '../components.js';

const ref = (n) => ({ $ref: `#/components/schemas/${n}` });

export const ordersPaths = {
  '/api/orders': {
    get: {
      tags: ['Orders'],
      summary: 'Listar pedidos',
      description: 'Incluye el nombre y email del cliente. No incluye los items (para ver el detalle usar GET /api/orders/{oid}).',
      parameters: [
        ...paginationParams,
        { name: 'status', in: 'query', schema: { type: 'string', enum: Object.values(ORDER_STATUS) } },
        { name: 'priority', in: 'query', schema: { type: 'string', enum: Object.values(ORDER_PRIORITY) } },
      ],
      responses: {
        200: paginatedResponse(ref('Order')),
        400: errorResponse(['INVALID_PAGINATION', 'VALIDATION_ERROR'], 'Paginación, estado o prioridad inválidos'),
        ...serverErrors,
      },
    },
    post: {
      tags: ['Orders'],
      summary: 'Crear pedido',
      description:
        'Valida que el cliente exista y tenga rol `user`, que los productos existan y tengan stock. ' +
        'Descuenta el stock, calcula el total con el precio actual y crea la entrega en estado `pending` (sin repartidor).',
      requestBody: jsonBody(ref('OrderInput'), {
        customerId: '665f1c2b9a1e4b0012ab34cd',
        items: [{ productId: '665f1c2b9a1e4b0012ab34ce', quantity: 2 }],
        priority: 'high',
        shippingAddress: { street: 'Av. Siempreviva 742', city: 'Rosario', postalCode: '2000' },
      }),
      responses: {
        201: successResponse(ref('Order'), 'Pedido creado'),
        400: errorResponse(['VALIDATION_ERROR', 'INVALID_ID', 'INVALID_JSON'], 'Datos inválidos o ids mal formados'),
        404: errorResponse(['USER_NOT_FOUND', 'PRODUCT_NOT_FOUND'], 'El cliente o algún producto no existen'),
        409: errorResponse(['INVALID_STATE'], 'No hay stock suficiente de algún producto'),
        ...serverErrors,
      },
    },
  },
  '/api/orders/{oid}': {
    parameters: [idParam('oid', 'Id del pedido')],
    get: {
      tags: ['Orders'],
      summary: 'Obtener un pedido',
      responses: {
        200: successResponse(ref('Order')),
        400: errorResponse(['INVALID_ID']),
        404: errorResponse(['ORDER_NOT_FOUND']),
        ...serverErrors,
      },
    },
  },
  '/api/orders/{oid}/status': {
    parameters: [idParam('oid', 'Id del pedido')],
    patch: {
      tags: ['Orders'],
      summary: 'Cambiar el estado de un pedido',
      description:
        'Cambios permitidos: `pending` → `preparing` | `cancelled`; `preparing` → `in_transit` | `cancelled`; `in_transit` → `delivered`. ' +
        '`delivered` y `cancelled` son finales. La entrega asociada cambia junto con el pedido ' +
        `(por ejemplo, pedido \`${ORDER_STATUS.DELIVERED}\` → entrega \`${DELIVERY_STATUS.COMPLETED}\`).`,
      requestBody: jsonBody(ref('OrderStatusInput')),
      responses: {
        200: successResponse(ref('Order'), 'Estado actualizado'),
        400: errorResponse(['VALIDATION_ERROR', 'INVALID_ID', 'INVALID_JSON'], 'Estado inexistente o id mal formado'),
        404: errorResponse(['ORDER_NOT_FOUND']),
        409: errorResponse(['INVALID_STATE'], 'El cambio de estado no está permitido (en details vienen los permitidos)'),
        ...serverErrors,
      },
    },
  },
};
