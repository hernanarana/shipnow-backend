import { DELIVERY_STATUS, FILE_FIELD, RECEIPT_ALLOWED_STATUSES, RECEIPT_TYPE, UPLOAD_FOLDERS } from '../../constants/index.js';
import {
  errorResponse,
  idParam,
  multipartBody,
  paginatedResponse,
  paginationParams,
  serverErrors,
  successResponse,
  uploadErrors,
} from '../components.js';

const did = idParam('did', 'Id de la entrega');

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
  '/api/deliveries/{did}': {
    parameters: [did],
    get: {
      tags: ['Deliveries'],
      summary: 'Obtener una entrega con sus comprobantes',
      responses: {
        200: successResponse({ $ref: '#/components/schemas/Delivery' }),
        400: errorResponse(['INVALID_ID']),
        404: errorResponse(['DELIVERY_NOT_FOUND']),
        ...serverErrors,
      },
    },
  },
  '/api/deliveries/{did}/receipts': {
    parameters: [did],
    post: {
      tags: ['Deliveries'],
      summary: 'Subir un comprobante de entrega',
      description:
        `Se manda como **multipart/form-data**, con el archivo en el campo \`${FILE_FIELD}\` (por ejemplo, la foto o el PDF firmado). ` +
        `Solo se puede para entregas en estado ${RECEIPT_ALLOWED_STATUSES.map((s) => `\`${s}\``).join(' o ')}. ` +
        `Se guarda en \`uploads/${UPLOAD_FOLDERS[RECEIPT_TYPE]}\` y los metadatos quedan en \`receipts\` de la entrega. Devuelve la entrega actualizada.`,
      requestBody: multipartBody(),
      responses: {
        201: successResponse({ $ref: '#/components/schemas/Delivery' }, 'Comprobante guardado y asociado a la entrega'),
        400: errorResponse(['FILE_REQUIRED', 'UNEXPECTED_FILE_FIELD', 'INVALID_ID'], 'Falta el archivo, vino en otro campo o el id está mal formado'),
        404: errorResponse(['DELIVERY_NOT_FOUND']),
        409: errorResponse(['INVALID_STATE'], 'La entrega todavía no salió (pending/assigned), falló, o ya tiene el máximo de comprobantes'),
        ...uploadErrors,
        500: errorResponse(['FILE_SAVE_FAILED', 'INTERNAL_ERROR'], 'No se pudo guardar el archivo en el servidor'),
        503: serverErrors[503],
      },
    },
  },
};
