import { DELIVERY_STATUS } from '../../constants/index.js';
import { errorResponse, paginatedResponse, paginationParams, serverErrors } from '../components.js';

export const deliveriesPaths = {
  '/api/deliveries': {
    get: {
      tags: ['Deliveries'],
      summary: 'Listar entregas',
      description:
        'Cada entrega viene con su pedido (code, status, priority) y su repartidor. ' +
        'El estado de la entrega acompaña al del pedido y se actualiza con PATCH /api/orders/{oid}/status.',
      parameters: [...paginationParams, { name: 'status', in: 'query', schema: { type: 'string', enum: Object.values(DELIVERY_STATUS) } }],
      responses: {
        200: paginatedResponse({ $ref: '#/components/schemas/Delivery' }),
        400: errorResponse(['INVALID_PAGINATION', 'VALIDATION_ERROR'], 'Paginación o estado inválidos'),
        ...serverErrors,
      },
    },
  },
};
