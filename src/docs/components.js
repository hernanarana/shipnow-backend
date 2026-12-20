import { config } from '../config/env.config.js';
import {
  ALLOWED_FILE_TYPES,
  DELIVERY_STATUS,
  DOCUMENT_TYPES,
  FILE_FIELD,
  RECEIPT_TYPE,
  MOCKS,
  MOCK_TYPES,
  ORDER_PRIORITY,
  ORDER_STATUS,
  PAGINATION,
  PRODUCT_CATEGORIES,
  PRODUCT_STATUS,
  USER_ROLES,
} from '../constants/index.js';
import { ERRORS } from '../errors/index.js';

// los enums salen de las mismas constantes que usa la API, asi la doc no se desactualiza

const ref = (name) => ({ $ref: `#/components/schemas/${name}` });
const objectId = { type: 'string', pattern: '^[a-f\\d]{24}$', example: '665f1c2b9a1e4b0012ab34cd' };
const date = { type: 'string', format: 'date-time' };

// arma una respuesta de error con un ejemplo por cada codigo posible
export const errorResponse = (codes, description) => {
  const examples = Object.fromEntries(
    codes.map((code) => [
      code,
      {
        summary: ERRORS[code].message,
        value: {
          status: 'error',
          error: { code, message: ERRORS[code].message },
          method: 'GET',
          path: '/api/...',
          timestamp: '2026-12-19T21:00:00.000Z',
        },
      },
    ]),
  );
  return {
    description: description ?? codes.join(' | '),
    content: { 'application/json': { schema: ref('Error'), examples } },
  };
};

// respuesta { status: 'success', payload } con el schema que corresponda
export const successResponse = (schema, description = 'OK') => ({
  description,
  content: {
    'application/json': {
      schema: { allOf: [ref('SuccessResponse'), { type: 'object', properties: { payload: schema } }] },
    },
  },
});

// listados paginados: { status, docs, total, page, limit, totalPages }
export const paginatedResponse = (itemSchema, description = 'Listado paginado') => ({
  description,
  content: {
    'application/json': {
      schema: { allOf: [ref('PaginatedResponse'), { type: 'object', properties: { docs: { type: 'array', items: itemSchema } } }] },
    },
  },
});

export const jsonBody = (schema, example) => ({
  required: true,
  content: { 'application/json': { schema, ...(example && { example }) } },
});

export const idParam = (name, description) => ({
  name,
  in: 'path',
  required: true,
  description,
  schema: objectId,
});

export const paginationParams = [
  { name: 'page', in: 'query', description: 'Número de página', schema: { type: 'integer', minimum: 1, default: 1 } },
  {
    name: 'limit',
    in: 'query',
    description: `Resultados por página (máximo ${PAGINATION.MAX_LIMIT}; si se pide más, se recorta)`,
    schema: { type: 'integer', minimum: 1, default: PAGINATION.DEFAULT_LIMIT },
  },
];

export const qtyParam = {
  name: 'qty',
  in: 'query',
  description: `Cantidad a generar: entero entre 1 y ${MOCKS.MAX_QTY}. Por defecto ${MOCKS.DEFAULT_QTY}`,
  schema: { type: 'integer', minimum: 1, maximum: MOCKS.MAX_QTY, default: MOCKS.DEFAULT_QTY },
};

// errores que puede devolver cualquier endpoint que use la base
export const serverErrors = {
  500: errorResponse(['INTERNAL_ERROR'], 'Error inesperado del servidor'),
  503: errorResponse(['DATABASE_UNAVAILABLE'], 'No hay conexión con MongoDB'),
};

const address = {
  type: 'object',
  required: ['street', 'city', 'postalCode'],
  properties: {
    street: { type: 'string', example: 'Av. Siempreviva 742' },
    city: { type: 'string', example: 'Rosario' },
    province: { type: 'string', example: 'Santa Fe' },
    postalCode: { type: 'string', example: '2000' },
  },
};

// body multipart/form-data para subir un archivo (y campos extra si hacen falta)
export const multipartBody = (extraProperties = {}, extraRequired = []) => ({
  required: true,
  content: {
    'multipart/form-data': {
      schema: {
        type: 'object',
        required: [FILE_FIELD, ...extraRequired],
        properties: {
          [FILE_FIELD]: {
            type: 'string',
            format: 'binary',
            description: `Archivo ${Object.values(ALLOWED_FILE_TYPES).flat().join(', ')} de hasta ${config.uploadMaxMb} MB. El campo se tiene que llamar "${FILE_FIELD}"`,
          },
          ...extraProperties,
        },
      },
    },
  },
});

// errores comunes de cualquier carga de archivos
export const uploadErrors = {
  413: errorResponse(['FILE_TOO_LARGE'], `El archivo supera ${config.uploadMaxMb} MB`),
  415: errorResponse(['INVALID_FILE_TYPE'], `Tipo no permitido. Se aceptan: ${Object.keys(ALLOWED_FILE_TYPES).join(', ')}`),
};

export const schemas = {
  Health: {
    type: 'object',
    properties: {
      status: { type: 'string', enum: ['ok', 'degraded'] },
      environment: { type: 'string', example: 'production' },
      uptimeSeconds: { type: 'integer', example: 3600 },
      timestamp: date,
      database: { type: 'string', enum: ['connected', 'disconnected'] },
    },
  },
  SuccessResponse: {
    type: 'object',
    description: 'Formato de toda respuesta exitosa con un solo recurso',
    required: ['status', 'payload'],
    properties: { status: { type: 'string', enum: ['success'] }, payload: {} },
  },
  PaginatedResponse: {
    type: 'object',
    description: 'Formato de los listados',
    properties: {
      status: { type: 'string', enum: ['success'] },
      docs: { type: 'array', items: {} },
      total: { type: 'integer', example: 42 },
      page: { type: 'integer', example: 1 },
      limit: { type: 'integer', example: 10 },
      totalPages: { type: 'integer', example: 5 },
    },
  },
  Error: {
    type: 'object',
    description: 'Formato de todos los errores (lo arma el middleware global)',
    required: ['status', 'error', 'method', 'path', 'timestamp'],
    properties: {
      status: { type: 'string', enum: ['error'] },
      error: {
        type: 'object',
        required: ['code', 'message'],
        properties: {
          code: { type: 'string', enum: Object.keys(ERRORS), example: 'USER_NOT_FOUND' },
          message: { type: 'string', example: 'No existe un usuario con id 665f1c2b9a1e4b0012ab34cd' },
          details: { description: 'Información extra cuando la hay (campos inválidos, valores permitidos, etc.)' },
        },
      },
      method: { type: 'string', example: 'GET' },
      path: { type: 'string', example: '/api/users/665f1c2b9a1e4b0012ab34cd' },
      timestamp: date,
    },
  },

  FileMetadata: {
    type: 'object',
    description: 'Datos del archivo guardados en la base (el archivo queda en la carpeta uploads/)',
    properties: {
      _id: objectId,
      originalName: { type: 'string', example: 'dni-frente.pdf' },
      fileName: { type: 'string', example: '1766242697000-a1b2c3d4e5f6.pdf', description: 'Nombre generado en el servidor' },
      path: { type: 'string', example: 'uploads/user-documents/1766242697000-a1b2c3d4e5f6.pdf' },
      mimeType: { type: 'string', enum: Object.keys(ALLOWED_FILE_TYPES) },
      size: { type: 'integer', example: 52344, description: 'En bytes' },
      documentType: { type: 'string', enum: [...Object.values(DOCUMENT_TYPES), RECEIPT_TYPE] },
      uploadedAt: date,
    },
  },

  User: {
    type: 'object',
    properties: {
      _id: objectId,
      first_name: { type: 'string', example: 'Ana' },
      last_name: { type: 'string', example: 'Pérez' },
      email: { type: 'string', format: 'email', example: 'ana.perez@test.com' },
      role: { type: 'string', enum: Object.values(USER_ROLES) },
      active: { type: 'boolean', example: true },
      documents: { type: 'array', items: ref('FileMetadata'), description: 'No viene en el listado, sí en el detalle' },
      createdAt: date,
      updatedAt: date,
    },
  },
  UserInput: {
    type: 'object',
    required: ['first_name', 'last_name', 'email', 'password'],
    properties: {
      first_name: { type: 'string', example: 'Ana' },
      last_name: { type: 'string', example: 'Pérez' },
      email: { type: 'string', format: 'email', example: 'ana.perez@test.com' },
      password: { type: 'string', minLength: 8, example: 'secreta123' },
      role: { type: 'string', enum: Object.values(USER_ROLES), default: USER_ROLES.USER },
    },
  },
  UserUpdate: {
    type: 'object',
    description: 'Al menos uno de los campos',
    properties: {
      first_name: { type: 'string' },
      last_name: { type: 'string' },
      email: { type: 'string', format: 'email' },
      password: { type: 'string', minLength: 8 },
      role: { type: 'string', enum: Object.values(USER_ROLES) },
    },
  },

  Product: {
    type: 'object',
    properties: {
      _id: objectId,
      title: { type: 'string', example: 'Caja mediana' },
      description: { type: 'string' },
      code: { type: 'string', example: 'CAJ-002' },
      price: { type: 'number', example: 1500 },
      stock: { type: 'integer', example: 40 },
      weightKg: { type: 'number', example: 0.3 },
      category: { type: 'string', enum: Object.values(PRODUCT_CATEGORIES) },
      status: { type: 'string', enum: Object.values(PRODUCT_STATUS) },
      createdAt: date,
      updatedAt: date,
    },
  },
  ProductInput: {
    type: 'object',
    required: ['title', 'code', 'price'],
    properties: {
      title: { type: 'string', example: 'Caja mediana' },
      description: { type: 'string' },
      code: { type: 'string', example: 'CAJ-002' },
      price: { type: 'number', minimum: 0, example: 1500 },
      stock: { type: 'integer', minimum: 0, default: 0, example: 40 },
      weightKg: { type: 'number', minimum: 0, example: 0.3 },
      category: { type: 'string', enum: Object.values(PRODUCT_CATEGORIES), default: PRODUCT_CATEGORIES.OTHER },
      status: { type: 'string', enum: Object.values(PRODUCT_STATUS), description: 'Si no se manda, se calcula según el stock' },
    },
  },

  ProductUpdate: {
    type: 'object',
    description: 'Al menos uno de los campos',
    properties: {
      title: { type: 'string' },
      description: { type: 'string' },
      code: { type: 'string' },
      price: { type: 'number', minimum: 0 },
      stock: { type: 'integer', minimum: 0 },
      weightKg: { type: 'number', minimum: 0 },
      category: { type: 'string', enum: Object.values(PRODUCT_CATEGORIES) },
      status: { type: 'string', enum: Object.values(PRODUCT_STATUS) },
    },
  },

  OrderItem: {
    type: 'object',
    description: 'Producto dentro de un pedido (se guarda el precio del momento)',
    properties: {
      product: { ...objectId, description: 'Id del producto (puede faltar en pedidos generados con mocks)' },
      title: { type: 'string', example: 'Caja mediana' },
      quantity: { type: 'integer', minimum: 1, example: 2 },
      unitPrice: { type: 'number', example: 1500 },
    },
  },
  OrderItemInput: {
    type: 'object',
    required: ['productId', 'quantity'],
    properties: {
      productId: objectId,
      quantity: { type: 'integer', minimum: 1, example: 2 },
    },
  },
  Address: address,
  Envio: {
    type: 'object',
    properties: {
      _id: objectId,
      code: { type: 'string', example: 'PED-3F9A1C2B' },
      customer: { description: 'Id del cliente, o sus datos (nombre y email) en el detalle y los listados', oneOf: [objectId, ref('User')] },
      items: { type: 'array', items: ref('OrderItem') },
      total: { type: 'number', example: 3000 },
      status: { type: 'string', enum: Object.values(ORDER_STATUS) },
      priority: { type: 'string', enum: Object.values(ORDER_PRIORITY) },
      shippingAddress: ref('Address'),
      history: { type: 'array', description: 'Recorrido de estados, del más viejo al más nuevo', items: ref('HistoryEntry') },
      createdAt: date,
      updatedAt: date,
    },
  },
  HistoryEntry: {
    type: 'object',
    properties: { status: { type: 'string', enum: Object.values(ORDER_STATUS) }, at: date },
  },
  EnvioInput: {
    type: 'object',
    required: ['customerId', 'items', 'shippingAddress'],
    properties: {
      customerId: { ...objectId, description: `Usuario con rol "${USER_ROLES.USER}"` },
      items: { type: 'array', minItems: 1, items: ref('OrderItemInput') },
      priority: { type: 'string', enum: Object.values(ORDER_PRIORITY), default: ORDER_PRIORITY.NORMAL },
      shippingAddress: ref('Address'),
    },
  },
  EnvioUpdate: {
    type: 'object',
    description: 'Solo se pueden cambiar la dirección y la prioridad, y solo mientras el envío está `pending` o `preparing`',
    minProperties: 1,
    properties: {
      shippingAddress: ref('Address'),
      priority: { type: 'string', enum: Object.values(ORDER_PRIORITY) },
    },
  },
  Tracking: {
    type: 'object',
    description: 'Seguimiento público: no incluye datos del cliente',
    properties: {
      code: { type: 'string', example: 'PED-3F9A1C2B' },
      status: { type: 'string', enum: Object.values(ORDER_STATUS) },
      priority: { type: 'string', enum: Object.values(ORDER_PRIORITY) },
      destinationCity: { type: 'string', example: 'Rosario' },
      history: { type: 'array', items: ref('HistoryEntry') },
      delivery: {
        type: 'object',
        nullable: true,
        properties: {
          status: { type: 'string', enum: Object.values(DELIVERY_STATUS) },
          courier: { type: 'string', nullable: true, description: 'Solo el nombre del repartidor', example: 'Lucía' },
          scheduledDate: { ...date, nullable: true },
          deliveredAt: { ...date, nullable: true },
        },
      },
      createdAt: date,
      updatedAt: date,
    },
  },
  DeletedEnvio: {
    type: 'object',
    properties: { _id: objectId, code: { type: 'string', example: 'PED-3F9A1C2B' } },
  },
  EnvioStatusInput: {
    type: 'object',
    required: ['status'],
    properties: { status: { type: 'string', enum: Object.values(ORDER_STATUS), example: ORDER_STATUS.PREPARING } },
  },

  Delivery: {
    type: 'object',
    properties: {
      _id: objectId,
      order: { description: 'Pedido (en el listado viene con code, status y priority)', oneOf: [objectId, { type: 'object' }] },
      courier: {
        description: `Repartidor (rol "${USER_ROLES.COURIER}"). Es null mientras la entrega está "${DELIVERY_STATUS.PENDING}"`,
        nullable: true,
        oneOf: [objectId, ref('User')],
      },
      status: { type: 'string', enum: Object.values(DELIVERY_STATUS) },
      scheduledDate: date,
      deliveredAt: date,
      notes: { type: 'string' },
      receipts: { type: 'array', items: ref('FileMetadata'), description: 'Comprobantes de entrega. No vienen en el listado, sí en el detalle' },
      createdAt: date,
      updatedAt: date,
    },
  },

  MockDataset: {
    type: 'object',
    description: 'Set completo y relacionado, sin guardar',
    properties: {
      customers: { type: 'array', items: ref('User') },
      couriers: { type: 'array', items: ref('User') },
      orders: { type: 'array', items: ref('Envio') },
      deliveries: { type: 'array', items: ref('Delivery') },
    },
  },
  SeedInput: {
    type: 'object',
    description: 'Opcional: también se puede mandar como query (?type=users&qty=10). Si vienen los dos, gana el body',
    properties: {
      type: { type: 'string', enum: [...Object.values(MOCK_TYPES), 'all'], default: MOCK_TYPES.USERS },
      qty: { type: 'integer', minimum: 1, maximum: MOCKS.MAX_QTY, default: MOCKS.DEFAULT_QTY },
    },
  },
  SeedResult: {
    type: 'object',
    properties: {
      insertados: {
        description: 'Cantidad insertada. Con type=all es un objeto { users, orders, deliveries }',
        oneOf: [{ type: 'integer', example: 10 }, { type: 'object', properties: { users: { type: 'integer' }, orders: { type: 'integer' }, deliveries: { type: 'integer' } } }],
      },
      coleccion: { type: 'string', enum: ['users', 'users (couriers)', 'orders', 'all'] },
      entregas: { type: 'integer', description: 'Solo con type=orders' },
      password: { type: 'string', description: 'Solo con type=all', example: MOCKS.PASSWORD },
    },
  },
  LoggerTestResult: {
    type: 'object',
    properties: {
      levels: { type: 'array', items: { type: 'string' }, example: ['debug', 'http', 'info', 'warning', 'error', 'fatal'] },
      activeLevel: { type: 'string', example: 'debug' },
      environment: { type: 'string', example: 'development' },
      files: {
        type: 'object',
        properties: { errors: { type: 'string', example: 'logs/error.log' }, all: { type: 'string', example: 'logs/combined.log' } },
      },
    },
  },
};
