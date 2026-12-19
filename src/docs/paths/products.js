import { PRODUCT_CATEGORIES } from '../../constants/index.js';
import { errorResponse, idParam, jsonBody, paginatedResponse, paginationParams, serverErrors, successResponse } from '../components.js';

const ref = (n) => ({ $ref: `#/components/schemas/${n}` });
const pid = idParam('pid', 'Id del producto');

export const productsPaths = {
  '/api/products': {
    get: {
      tags: ['Products'],
      summary: 'Listar productos',
      description: 'Por defecto solo muestra productos con stock y no discontinuados. Con `all=true` muestra todos.',
      parameters: [
        ...paginationParams,
        { name: 'all', in: 'query', description: 'Incluir sin stock y discontinuados', schema: { type: 'string', enum: ['true', 'false'] } },
        { name: 'category', in: 'query', schema: { type: 'string', enum: Object.values(PRODUCT_CATEGORIES) } },
      ],
      responses: {
        200: paginatedResponse(ref('Product')),
        400: errorResponse(['INVALID_PAGINATION', 'VALIDATION_ERROR'], 'Paginación o categoría inválidas'),
        ...serverErrors,
      },
    },
    post: {
      tags: ['Products'],
      summary: 'Crear producto',
      description: 'Si el stock es 0 queda `out_of_stock`; si no, `available`.',
      requestBody: jsonBody(ref('ProductInput')),
      responses: {
        201: successResponse(ref('Product'), 'Producto creado'),
        400: errorResponse(['VALIDATION_ERROR', 'INVALID_JSON']),
        409: errorResponse(['DUPLICATE_PRODUCT_CODE']),
        ...serverErrors,
      },
    },
  },
  '/api/products/{pid}': {
    parameters: [pid],
    get: {
      tags: ['Products'],
      summary: 'Obtener un producto',
      responses: {
        200: successResponse(ref('Product')),
        400: errorResponse(['INVALID_ID']),
        404: errorResponse(['PRODUCT_NOT_FOUND']),
        ...serverErrors,
      },
    },
    put: {
      tags: ['Products'],
      summary: 'Editar un producto',
      description: 'El estado se recalcula según el stock (salvo que esté discontinuado).',
      requestBody: jsonBody(ref('ProductUpdate'), { stock: 0 }),
      responses: {
        200: successResponse(ref('Product'), 'Producto actualizado'),
        400: errorResponse(['INVALID_ID', 'VALIDATION_ERROR', 'INVALID_JSON']),
        404: errorResponse(['PRODUCT_NOT_FOUND']),
        409: errorResponse(['DUPLICATE_PRODUCT_CODE']),
        ...serverErrors,
      },
    },
    delete: {
      tags: ['Products'],
      summary: 'Borrar un producto',
      responses: {
        200: successResponse({ type: 'object', properties: { _id: { type: 'string' }, code: { type: 'string' } } }, 'Producto borrado'),
        400: errorResponse(['INVALID_ID']),
        404: errorResponse(['PRODUCT_NOT_FOUND']),
        ...serverErrors,
      },
    },
  },
};
