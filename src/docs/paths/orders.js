import {
  DELIVERY_STATUS,
  ORDER_DELETABLE_STATUSES,
  ORDER_EDITABLE_STATUSES,
  ORDER_PRIORITY,
  ORDER_STATUS,
} from '../../constants/index.js';
import { errorResponse, idParam, jsonBody, paginatedResponse, paginationParams, serverErrors, successResponse } from '../components.js';

const ref = (n) => ({ $ref: `#/components/schemas/${n}` });

export const ordersPaths = {
  '/api/orders': {
    get: {
      tags: ['Envíos'],
      summary: 'Listar envíos',
      description: 'Incluye el nombre y email del cliente. No incluye los items (para ver el detalle usar GET /api/orders/{oid}).',
      parameters: [
        ...paginationParams,
        { name: 'status', in: 'query', schema: { type: 'string', enum: Object.values(ORDER_STATUS) } },
        { name: 'priority', in: 'query', schema: { type: 'string', enum: Object.values(ORDER_PRIORITY) } },
      ],
      responses: {
        200: paginatedResponse(ref('Envio')),
        400: errorResponse(['INVALID_PAGINATION', 'VALIDATION_ERROR'], 'Paginación, estado o prioridad inválidos'),
        ...serverErrors,
      },
    },
    post: {
      tags: ['Envíos'],
      summary: 'Crear envío',
      description:
        'Valida que el cliente exista y tenga rol `user`, que los productos existan y tengan stock. ' +
        'Descuenta el stock, calcula el total con el precio actual y crea la entrega en estado `pending` (sin repartidor).',
      requestBody: jsonBody(ref('EnvioInput'), {
        customerId: '665f1c2b9a1e4b0012ab34cd',
        items: [{ productId: '665f1c2b9a1e4b0012ab34ce', quantity: 2 }],
        priority: 'high',
        shippingAddress: { street: 'Av. Siempreviva 742', city: 'Rosario', postalCode: '2000' },
      }),
      responses: {
        201: successResponse(ref('Envio'), 'Pedido creado'),
        400: errorResponse(['VALIDATION_ERROR', 'INVALID_ID', 'INVALID_JSON'], 'Datos inválidos o ids mal formados'),
        404: errorResponse(['USER_NOT_FOUND', 'PRODUCT_NOT_FOUND'], 'El cliente o algún producto no existen'),
        409: errorResponse(['INVALID_STATE'], 'No hay stock suficiente de algún producto'),
        ...serverErrors,
      },
    },
  },
  '/api/orders/tracking/{code}': {
    get: {
      tags: ['Envíos'],
      summary: 'Seguimiento de un envío por código',
      description:
        'Pensado para que el cliente consulte dónde está su envío con el código que recibe (por ejemplo `PED-3F9A1C2B`). ' +
        'Devuelve el estado, la ciudad de destino, el recorrido de estados y el estado de la entrega. ' +
        'No devuelve datos personales del cliente; del repartidor solo el nombre. El código no distingue mayúsculas.',
      parameters: [
        {
          name: 'code',
          in: 'path',
          required: true,
          description: 'Código del envío: PED- y 8 letras o números',
          schema: { type: 'string', example: 'PED-3F9A1C2B' },
        },
      ],
      responses: {
        200: successResponse(ref('Tracking')),
        400: errorResponse(['VALIDATION_ERROR'], 'El código no tiene el formato PED-XXXXXXXX'),
        404: errorResponse(['ORDER_NOT_FOUND'], 'No hay ningún envío con ese código'),
        ...serverErrors,
      },
    },
  },
  '/api/orders/{oid}': {
    parameters: [idParam('oid', 'Id del pedido')],
    get: {
      tags: ['Envíos'],
      summary: 'Obtener un envío',
      responses: {
        200: successResponse(ref('Envio')),
        400: errorResponse(['INVALID_ID']),
        404: errorResponse(['ORDER_NOT_FOUND']),
        ...serverErrors,
      },
    },
    put: {
      tags: ['Envíos'],
      summary: 'Editar un envío',
      description:
        `Cambia la dirección de entrega y/o la prioridad. Solo mientras el envío está ${ORDER_EDITABLE_STATUSES.map((s) => `\`${s}\``).join(' o ')}. ` +
        'Los items y el total no se editan; el estado se cambia con PATCH /api/orders/{oid}/status.',
      requestBody: jsonBody(ref('EnvioUpdate'), {
        priority: 'urgent',
        shippingAddress: { street: 'San Martín 1200', city: 'Córdoba', postalCode: '5000' },
      }),
      responses: {
        200: successResponse(ref('Envio'), 'Envío actualizado'),
        400: errorResponse(['VALIDATION_ERROR', 'INVALID_ID', 'INVALID_JSON'], 'Campos no editables, dirección incompleta o prioridad inválida'),
        404: errorResponse(['ORDER_NOT_FOUND']),
        409: errorResponse(['INVALID_STATE'], 'El envío ya salió o terminó y no se puede editar'),
        ...serverErrors,
      },
    },
    delete: {
      tags: ['Envíos'],
      summary: 'Borrar un envío',
      description:
        `Solo se borran envíos ${ORDER_DELETABLE_STATUSES.map((s) => `\`${s}\``).join(' o ')}. ` +
        'Si estaba pendiente, el stock de los productos vuelve a estar disponible. También se borra su entrega.',
      responses: {
        200: successResponse(ref('DeletedEnvio'), 'Envío borrado'),
        400: errorResponse(['INVALID_ID']),
        404: errorResponse(['ORDER_NOT_FOUND']),
        409: errorResponse(['INVALID_STATE'], 'El envío está en curso o ya fue entregado'),
        ...serverErrors,
      },
    },
  },
  '/api/orders/{oid}/status': {
    parameters: [idParam('oid', 'Id del pedido')],
    patch: {
      tags: ['Envíos'],
      summary: 'Cambiar el estado de un envío',
      description:
        'Cambios permitidos: `pending` → `preparing` | `cancelled`; `preparing` → `in_transit` | `cancelled`; `in_transit` → `delivered`. ' +
        '`delivered` y `cancelled` son finales. La entrega asociada cambia junto con el pedido ' +
        `(por ejemplo, pedido \`${ORDER_STATUS.DELIVERED}\` → entrega \`${DELIVERY_STATUS.COMPLETED}\`).`,
      requestBody: jsonBody(ref('EnvioStatusInput')),
      responses: {
        200: successResponse(ref('Envio'), 'Estado actualizado'),
        400: errorResponse(['VALIDATION_ERROR', 'INVALID_ID', 'INVALID_JSON'], 'Estado inexistente o id mal formado'),
        404: errorResponse(['ORDER_NOT_FOUND']),
        409: errorResponse(['INVALID_STATE'], 'El cambio de estado no está permitido (en details vienen los permitidos)'),
        ...serverErrors,
      },
    },
  },
};
