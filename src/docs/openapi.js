import { env } from '../config/env.js';
import {
  ALLOWED_FILE_TYPES,
  DELIVERY_STATUS,
  FILE_CATEGORIES,
  SERVICE_TYPES,
  SHIPMENT_STATUS,
  USER_ROLES,
} from '../constants/index.js';

const ref = (name) => ({ $ref: `#/components/schemas/${name}` });
const resp = (name) => ({ $ref: `#/components/responses/${name}` });

const success = (schema, description = 'OK') => ({
  description,
  content: {
    'application/json': {
      schema: { allOf: [ref('SuccessResponse'), { type: 'object', properties: { payload: schema } }] },
    },
  },
});

const paginated = (itemSchema) => ({
  description: 'Listado paginado',
  content: {
    'application/json': {
      schema: {
        type: 'object',
        properties: {
          status: { type: 'string', example: 'success' },
          payload: { type: 'array', items: itemSchema },
          pagination: ref('Pagination'),
        },
      },
    },
  },
});

const jsonBody = (schema, required = true) => ({ required, content: { 'application/json': { schema } } });

const idParam = (name, description) => ({
  name,
  in: 'path',
  required: true,
  description,
  schema: { type: 'string', pattern: '^[a-f\\d]{24}$', example: '665f1c2b9a1e4b0012ab34cd' },
});

const paginationParams = [
  { name: 'page', in: 'query', schema: { type: 'integer', minimum: 1, default: 1 } },
  {
    name: 'limit',
    in: 'query',
    description: `Tamaño de página (máximo ${env.PAGINATION_MAX_LIMIT}; valores mayores se recortan)`,
    schema: { type: 'integer', minimum: 1, default: 10, maximum: env.PAGINATION_MAX_LIMIT },
  },
];

const fileUploadBody = (field, multiple = false) => ({
  required: true,
  content: {
    'multipart/form-data': {
      schema: {
        type: 'object',
        required: [field],
        properties: {
          [field]: multiple
            ? { type: 'array', items: { type: 'string', format: 'binary' }, maxItems: env.MAX_FILES_PER_UPLOAD }
            : { type: 'string', format: 'binary' },
        },
      },
    },
  },
});

const uploadErrors = {
  400: resp('FileRequired'),
  404: resp('NotFound'),
  413: resp('FileTooLarge'),
  415: resp('InvalidFileType'),
  500: resp('InternalError'),
};

const address = {
  type: 'object',
  required: ['street', 'city', 'postalCode'],
  properties: {
    street: { type: 'string', example: 'Av. Corrientes 1234' },
    city: { type: 'string', example: 'Buenos Aires' },
    province: { type: 'string', example: 'CABA' },
    postalCode: { type: 'string', example: '1043' },
    country: { type: 'string', example: 'Argentina' },
  },
};

const errorExample = (code, message) => ({
  description: message,
  content: {
    'application/json': {
      schema: ref('Error'),
      example: {
        status: 'error',
        error: { code, message },
        path: '/api/...',
        timestamp: '2026-12-07T22:00:00.000Z',
      },
    },
  },
});

export const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'ShipNow API',
    version: '1.0.0',
    description:
      'API REST de ShipNow para gestionar usuarios, envíos (con tracking), entregas, carga de archivos y datos simulados.\n\n' +
      'Todas las respuestas exitosas tienen la forma `{ status: "success", payload }` y los errores ' +
      '`{ status: "error", error: { code, message, details? }, path, timestamp }`.',
  },
  servers: [{ url: '/', description: 'Servidor actual' }],
  tags: [
    { name: 'Health', description: 'Estado del servicio' },
    { name: 'Users', description: 'Usuarios (remitentes, repartidores y administradores)' },
    { name: 'Shipments', description: 'CRUD de envíos y cambios de estado' },
    { name: 'Tracking', description: 'Seguimiento público de un envío' },
    { name: 'Deliveries', description: 'Entregas asignadas a repartidores' },
    { name: 'Mocks', description: 'Generación de datos simulados (endpoint interno)' },
    { name: 'Logger', description: 'Prueba de niveles de log (endpoint interno)' },
  ],
  paths: {
    '/api/health': {
      get: {
        tags: ['Health'],
        summary: 'Health check',
        responses: {
          200: success(ref('Health'), 'Servicio y base de datos operativos'),
          503: success(ref('Health'), 'Servicio degradado (base de datos desconectada)'),
        },
      },
    },

    '/api/users': {
      get: {
        tags: ['Users'],
        summary: 'Listar usuarios (paginado)',
        parameters: [...paginationParams, { name: 'role', in: 'query', schema: { type: 'string', enum: Object.values(USER_ROLES) } }],
        responses: { 200: paginated(ref('User')), 400: resp('ValidationError') },
      },
      post: {
        tags: ['Users'],
        summary: 'Crear usuario',
        requestBody: jsonBody(ref('UserInput')),
        responses: { 201: success(ref('User'), 'Usuario creado'), 400: resp('ValidationError'), 409: resp('Conflict') },
      },
    },
    '/api/users/{uid}': {
      parameters: [idParam('uid', 'Id del usuario')],
      get: {
        tags: ['Users'],
        summary: 'Obtener usuario por id',
        responses: { 200: success(ref('User')), 400: resp('ValidationError'), 404: resp('NotFound') },
      },
      put: {
        tags: ['Users'],
        summary: 'Actualizar usuario',
        requestBody: jsonBody(ref('UserUpdate')),
        responses: { 200: success(ref('User')), 400: resp('ValidationError'), 404: resp('NotFound'), 409: resp('Conflict') },
      },
      delete: {
        tags: ['Users'],
        summary: 'Eliminar usuario (no puede tener envíos activos)',
        responses: { 200: success(ref('DeletedResource')), 404: resp('NotFound'), 409: resp('InvalidState') },
      },
    },
    '/api/users/{uid}/documents': {
      parameters: [idParam('uid', 'Id del usuario')],
      post: {
        tags: ['Users'],
        summary: 'Subir documentos del usuario',
        description: `Campo \`documents\`, hasta ${env.MAX_FILES_PER_UPLOAD} archivos de ${env.MAX_FILE_SIZE_MB} MB como máximo. Tipos: ${Object.keys(ALLOWED_FILE_TYPES).join(', ')}.`,
        requestBody: fileUploadBody('documents', true),
        responses: { 201: success({ type: 'array', items: ref('FileMetadata') }, 'Documentos guardados'), ...uploadErrors },
      },
    },

    '/api/shipments': {
      get: {
        tags: ['Shipments'],
        summary: 'Listar envíos (paginado, sin historial ni comprobantes)',
        parameters: [
          ...paginationParams,
          { name: 'status', in: 'query', schema: { type: 'string', enum: Object.values(SHIPMENT_STATUS) } },
          { name: 'sender', in: 'query', schema: { type: 'string' }, description: 'Id del remitente' },
        ],
        responses: { 200: paginated(ref('Shipment')), 400: resp('ValidationError') },
      },
      post: {
        tags: ['Shipments'],
        summary: 'Crear envío',
        description: 'Genera el número de tracking, calcula el costo y la fecha estimada de entrega. Queda en estado `pending`.',
        requestBody: jsonBody(ref('ShipmentInput')),
        responses: { 201: success(ref('Shipment'), 'Envío creado'), 400: resp('ValidationError'), 404: resp('NotFound') },
      },
    },
    '/api/shipments/{sid}': {
      parameters: [idParam('sid', 'Id del envío')],
      get: {
        tags: ['Shipments'],
        summary: 'Obtener envío por id',
        responses: { 200: success(ref('Shipment')), 400: resp('ValidationError'), 404: resp('NotFound') },
      },
      put: {
        tags: ['Shipments'],
        summary: 'Actualizar datos del envío (solo en estado pending)',
        requestBody: jsonBody(ref('ShipmentUpdate')),
        responses: {
          200: success(ref('Shipment')),
          400: resp('ValidationError'),
          404: resp('NotFound'),
          409: resp('InvalidState'),
        },
      },
      delete: {
        tags: ['Shipments'],
        summary: 'Eliminar envío (solo pending o cancelled)',
        responses: { 200: success(ref('DeletedResource')), 404: resp('NotFound'), 409: resp('InvalidState') },
      },
    },
    '/api/shipments/{sid}/status': {
      parameters: [idParam('sid', 'Id del envío')],
      patch: {
        tags: ['Shipments'],
        summary: 'Cambiar el estado de un envío',
        description:
          'Transiciones válidas: pending → in_transit | cancelled; in_transit → out_for_delivery | returned; ' +
          'out_for_delivery → delivered | in_transit | returned. delivered, cancelled y returned son finales.',
        requestBody: jsonBody(ref('StatusChange')),
        responses: {
          200: success(ref('Shipment')),
          400: resp('ValidationError'),
          404: resp('NotFound'),
          409: resp('InvalidState'),
        },
      },
    },
    '/api/shipments/{sid}/receipts': {
      parameters: [idParam('sid', 'Id del envío')],
      post: {
        tags: ['Shipments'],
        summary: 'Subir comprobante del envío',
        description: `Campo \`receipt\`, un archivo de hasta ${env.MAX_FILE_SIZE_MB} MB.`,
        requestBody: fileUploadBody('receipt'),
        responses: { 201: success(ref('FileMetadata'), 'Comprobante guardado'), ...uploadErrors },
      },
    },

    '/api/tracking/{trackingNumber}': {
      get: {
        tags: ['Tracking'],
        summary: 'Seguimiento público de un envío',
        parameters: [{ name: 'trackingNumber', in: 'path', required: true, schema: { type: 'string', example: 'SN-20261207-7F3A9C21' } }],
        responses: { 200: success(ref('TrackingInfo')), 404: resp('NotFound') },
      },
    },

    '/api/deliveries': {
      get: {
        tags: ['Deliveries'],
        summary: 'Listar entregas (paginado)',
        parameters: [
          ...paginationParams,
          { name: 'status', in: 'query', schema: { type: 'string', enum: Object.values(DELIVERY_STATUS) } },
          { name: 'courier', in: 'query', schema: { type: 'string' }, description: 'Id del repartidor' },
        ],
        responses: { 200: paginated(ref('Delivery')), 400: resp('ValidationError') },
      },
      post: {
        tags: ['Deliveries'],
        summary: 'Programar una entrega',
        description: 'El envío debe estar `in_transit` y el usuario debe tener rol `courier`. El envío pasa a `out_for_delivery`.',
        requestBody: jsonBody(ref('DeliveryInput')),
        responses: {
          201: success(ref('Delivery'), 'Entrega programada'),
          400: resp('ValidationError'),
          404: resp('NotFound'),
          409: resp('InvalidState'),
        },
      },
    },
    '/api/deliveries/{did}': {
      parameters: [idParam('did', 'Id de la entrega')],
      get: {
        tags: ['Deliveries'],
        summary: 'Obtener entrega por id',
        responses: { 200: success(ref('Delivery')), 400: resp('ValidationError'), 404: resp('NotFound') },
      },
    },
    '/api/deliveries/{did}/complete': {
      parameters: [idParam('did', 'Id de la entrega')],
      patch: {
        tags: ['Deliveries'],
        summary: 'Marcar entrega como completada (el envío pasa a delivered)',
        requestBody: jsonBody(ref('DeliveryComplete')),
        responses: {
          200: success(ref('Delivery')),
          400: resp('ValidationError'),
          404: resp('NotFound'),
          409: resp('InvalidState'),
        },
      },
    },
    '/api/deliveries/{did}/fail': {
      parameters: [idParam('did', 'Id de la entrega')],
      patch: {
        tags: ['Deliveries'],
        summary: 'Marcar entrega como fallida (el envío vuelve a in_transit)',
        requestBody: jsonBody(ref('DeliveryFail')),
        responses: {
          200: success(ref('Delivery')),
          400: resp('ValidationError'),
          404: resp('NotFound'),
          409: resp('InvalidState'),
        },
      },
    },
    '/api/deliveries/{did}/proofs': {
      parameters: [idParam('did', 'Id de la entrega')],
      post: {
        tags: ['Deliveries'],
        summary: 'Subir comprobante de entrega (foto o PDF firmado)',
        requestBody: fileUploadBody('proof'),
        responses: { 201: success(ref('FileMetadata'), 'Comprobante guardado'), ...uploadErrors },
      },
    },

    '/api/mocks/users': {
      get: {
        tags: ['Mocks'],
        summary: 'Generar usuarios simulados (no se guardan)',
        security: [{ InternalKey: [] }],
        parameters: [{ name: 'qty', in: 'query', schema: { type: 'integer', minimum: 1, maximum: env.MOCKS_MAX_QTY, default: 50 } }],
        responses: { 200: success({ type: 'array', items: ref('User') }), 400: resp('InvalidMockQuantity'), 403: resp('Forbidden') },
      },
    },
    '/api/mocks/shipments': {
      get: {
        tags: ['Mocks'],
        summary: 'Generar envíos simulados (no se guardan)',
        security: [{ InternalKey: [] }],
        parameters: [{ name: 'qty', in: 'query', schema: { type: 'integer', minimum: 1, maximum: env.MOCKS_MAX_QTY, default: 20 } }],
        responses: { 200: success({ type: 'array', items: ref('Shipment') }), 400: resp('InvalidMockQuantity'), 403: resp('Forbidden') },
      },
    },
    '/api/mocks/generateData': {
      post: {
        tags: ['Mocks'],
        summary: 'Generar e insertar usuarios y envíos simulados en la base',
        security: [{ InternalKey: [] }],
        requestBody: jsonBody(ref('MocksGenerateInput')),
        responses: {
          201: success(ref('MocksGenerateResult'), 'Datos insertados'),
          400: resp('InvalidMockQuantity'),
          403: resp('Forbidden'),
        },
      },
    },

    '/api/loggerTest': {
      get: {
        tags: ['Logger'],
        summary: 'Emitir un log de cada nivel',
        security: [{ InternalKey: [] }],
        responses: { 200: success(ref('LoggerTestResult')), 403: resp('Forbidden') },
      },
    },
  },

  components: {
    securitySchemes: {
      InternalKey: {
        type: 'apiKey',
        in: 'header',
        name: 'x-internal-key',
        description: 'Solo requerido si se configuró INTERNAL_API_KEY.',
      },
    },
    schemas: {
      SuccessResponse: {
        type: 'object',
        required: ['status', 'payload'],
        properties: { status: { type: 'string', example: 'success' }, payload: {} },
      },
      Error: {
        type: 'object',
        required: ['status', 'error'],
        properties: {
          status: { type: 'string', example: 'error' },
          error: {
            type: 'object',
            required: ['code', 'message'],
            properties: {
              code: {
                type: 'string',
                enum: [
                  'VALIDATION_ERROR',
                  'NOT_FOUND',
                  'ROUTE_NOT_FOUND',
                  'INVALID_STATE',
                  'CONFLICT',
                  'FILE_REQUIRED',
                  'INVALID_FILE_TYPE',
                  'FILE_TOO_LARGE',
                  'INVALID_MOCK_QUANTITY',
                  'FORBIDDEN',
                  'PAYLOAD_TOO_LARGE',
                  'TOO_MANY_REQUESTS',
                  'INTERNAL_ERROR',
                ],
              },
              message: { type: 'string' },
              details: { description: 'Información adicional (por ejemplo, errores por campo)' },
            },
          },
          path: { type: 'string', example: '/api/shipments/123' },
          timestamp: { type: 'string', format: 'date-time' },
        },
      },
      Pagination: {
        type: 'object',
        properties: {
          page: { type: 'integer' },
          limit: { type: 'integer' },
          totalDocs: { type: 'integer' },
          totalPages: { type: 'integer' },
          hasPrevPage: { type: 'boolean' },
          hasNextPage: { type: 'boolean' },
        },
      },
      DeletedResource: { type: 'object', properties: { _id: { type: 'string' } }, additionalProperties: true },
      FileMetadata: {
        type: 'object',
        properties: {
          _id: { type: 'string' },
          category: { type: 'string', enum: Object.values(FILE_CATEGORIES) },
          originalName: { type: 'string', example: 'dni.pdf' },
          fileName: { type: 'string', example: '1733612400000-3f2c....pdf' },
          path: { type: 'string', example: 'documents/1733612400000-3f2c....pdf' },
          mimeType: { type: 'string', enum: Object.keys(ALLOWED_FILE_TYPES) },
          size: { type: 'integer', example: 52344 },
          uploadedAt: { type: 'string', format: 'date-time' },
        },
      },
      Health: {
        type: 'object',
        properties: {
          status: { type: 'string', enum: ['ok', 'degraded'] },
          service: { type: 'string' },
          version: { type: 'string' },
          environment: { type: 'string' },
          uptimeSeconds: { type: 'integer' },
          timestamp: { type: 'string', format: 'date-time' },
          database: { type: 'string', enum: ['connected', 'disconnected'] },
          memoryMB: { type: 'integer' },
        },
      },
      User: {
        type: 'object',
        properties: {
          _id: { type: 'string' },
          first_name: { type: 'string', example: 'Ana' },
          last_name: { type: 'string', example: 'García' },
          email: { type: 'string', format: 'email', example: 'ana@shipnow.com' },
          phone: { type: 'string', example: '+54 11 5555-5555' },
          role: { type: 'string', enum: Object.values(USER_ROLES) },
          documents: { type: 'array', items: ref('FileMetadata') },
          createdAt: { type: 'string', format: 'date-time' },
          updatedAt: { type: 'string', format: 'date-time' },
        },
      },
      UserInput: {
        type: 'object',
        required: ['first_name', 'last_name', 'email', 'password'],
        properties: {
          first_name: { type: 'string', example: 'Ana' },
          last_name: { type: 'string', example: 'García' },
          email: { type: 'string', format: 'email', example: 'ana@shipnow.com' },
          password: { type: 'string', minLength: 8, example: 'secreta123' },
          phone: { type: 'string' },
          role: { type: 'string', enum: Object.values(USER_ROLES), default: USER_ROLES.USER },
        },
      },
      UserUpdate: {
        type: 'object',
        minProperties: 1,
        properties: {
          first_name: { type: 'string' },
          last_name: { type: 'string' },
          email: { type: 'string', format: 'email' },
          password: { type: 'string', minLength: 8 },
          phone: { type: 'string' },
          role: { type: 'string', enum: Object.values(USER_ROLES) },
        },
      },
      Address: address,
      Package: {
        type: 'object',
        required: ['weightKg'],
        properties: {
          weightKg: { type: 'number', minimum: 0.01, maximum: 70, example: 2.5 },
          lengthCm: { type: 'number', example: 30 },
          widthCm: { type: 'number', example: 20 },
          heightCm: { type: 'number', example: 15 },
          description: { type: 'string', example: 'Libros' },
          declaredValue: { type: 'number', example: 25000 },
        },
      },
      Recipient: {
        type: 'object',
        required: ['name', 'address'],
        properties: {
          name: { type: 'string', example: 'Juan Pérez' },
          phone: { type: 'string' },
          email: { type: 'string', format: 'email' },
          address: ref('Address'),
        },
      },
      StatusHistoryEntry: {
        type: 'object',
        properties: {
          status: { type: 'string', enum: Object.values(SHIPMENT_STATUS) },
          note: { type: 'string' },
          location: { type: 'string' },
          changedAt: { type: 'string', format: 'date-time' },
        },
      },
      Shipment: {
        type: 'object',
        description: 'Envío',
        properties: {
          _id: { type: 'string' },
          trackingNumber: { type: 'string', example: 'SN-20261207-7F3A9C21' },
          sender: { description: 'Id del remitente (o el usuario poblado en el detalle)', oneOf: [{ type: 'string' }, ref('User')] },
          recipient: ref('Recipient'),
          origin: ref('Address'),
          package: ref('Package'),
          serviceType: { type: 'string', enum: Object.values(SERVICE_TYPES) },
          status: { type: 'string', enum: Object.values(SHIPMENT_STATUS) },
          statusHistory: { type: 'array', items: ref('StatusHistoryEntry') },
          cost: { type: 'number', example: 6200 },
          estimatedDeliveryDate: { type: 'string', format: 'date-time' },
          deliveredAt: { type: 'string', format: 'date-time' },
          receipts: { type: 'array', items: ref('FileMetadata') },
          createdAt: { type: 'string', format: 'date-time' },
          updatedAt: { type: 'string', format: 'date-time' },
        },
      },
      ShipmentInput: {
        type: 'object',
        required: ['sender', 'recipient', 'origin', 'package'],
        properties: {
          sender: { type: 'string', example: '665f1c2b9a1e4b0012ab34cd' },
          recipient: ref('Recipient'),
          origin: ref('Address'),
          package: ref('Package'),
          serviceType: { type: 'string', enum: Object.values(SERVICE_TYPES), default: SERVICE_TYPES.STANDARD },
        },
      },
      ShipmentUpdate: {
        type: 'object',
        minProperties: 1,
        properties: {
          recipient: ref('Recipient'),
          origin: ref('Address'),
          package: ref('Package'),
          serviceType: { type: 'string', enum: Object.values(SERVICE_TYPES) },
        },
      },
      StatusChange: {
        type: 'object',
        required: ['status'],
        properties: {
          status: { type: 'string', enum: Object.values(SHIPMENT_STATUS), example: SHIPMENT_STATUS.IN_TRANSIT },
          note: { type: 'string', example: 'Despachado desde el centro de distribución' },
          location: { type: 'string', example: 'Córdoba' },
        },
      },
      TrackingInfo: {
        type: 'object',
        properties: {
          trackingNumber: { type: 'string' },
          status: { type: 'string', enum: Object.values(SHIPMENT_STATUS) },
          serviceType: { type: 'string', enum: Object.values(SERVICE_TYPES) },
          origin: { type: 'object', properties: { city: { type: 'string' }, province: { type: 'string' } } },
          recipient: {
            type: 'object',
            properties: { address: { type: 'object', properties: { city: { type: 'string' }, province: { type: 'string' } } } },
          },
          statusHistory: { type: 'array', items: ref('StatusHistoryEntry') },
          estimatedDeliveryDate: { type: 'string', format: 'date-time' },
          deliveredAt: { type: 'string', format: 'date-time' },
        },
      },
      Delivery: {
        type: 'object',
        properties: {
          _id: { type: 'string' },
          shipment: { description: 'Id del envío (poblado en el detalle)', oneOf: [{ type: 'string' }, { type: 'object' }] },
          courier: { description: 'Id del repartidor (poblado en el detalle)', oneOf: [{ type: 'string' }, { type: 'object' }] },
          status: { type: 'string', enum: Object.values(DELIVERY_STATUS) },
          scheduledDate: { type: 'string', format: 'date-time' },
          completedAt: { type: 'string', format: 'date-time' },
          receivedBy: { type: 'string' },
          notes: { type: 'string' },
          proofs: { type: 'array', items: ref('FileMetadata') },
        },
      },
      DeliveryInput: {
        type: 'object',
        required: ['shipmentId', 'courierId', 'scheduledDate'],
        properties: {
          shipmentId: { type: 'string' },
          courierId: { type: 'string' },
          scheduledDate: { type: 'string', format: 'date-time', example: '2026-12-10T14:00:00.000Z' },
          notes: { type: 'string' },
        },
      },
      DeliveryComplete: {
        type: 'object',
        required: ['receivedBy'],
        properties: { receivedBy: { type: 'string', example: 'Juan Pérez' }, notes: { type: 'string' } },
      },
      DeliveryFail: {
        type: 'object',
        required: ['reason'],
        properties: { reason: { type: 'string', example: 'Destinatario ausente' } },
      },
      MocksGenerateInput: {
        type: 'object',
        properties: {
          users: { type: 'integer', minimum: 0, maximum: env.MOCKS_MAX_QTY, example: 10 },
          shipments: { type: 'integer', minimum: 0, maximum: env.MOCKS_MAX_QTY, example: 30 },
        },
      },
      MocksGenerateResult: {
        type: 'object',
        properties: {
          users: { type: 'integer' },
          shipments: { type: 'integer' },
          defaultPassword: { type: 'string', example: 'coder123' },
        },
      },
      LoggerTestResult: {
        type: 'object',
        properties: {
          levels: { type: 'array', items: { type: 'string' } },
          activeLevel: { type: 'string' },
          environment: { type: 'string' },
        },
      },
    },
    responses: {
      ValidationError: errorExample('VALIDATION_ERROR', 'Datos inválidos'),
      NotFound: errorExample('NOT_FOUND', 'Recurso no encontrado'),
      InvalidState: errorExample('INVALID_STATE', 'La operación no es válida para el estado actual'),
      Conflict: errorExample('CONFLICT', 'El recurso ya existe'),
      FileRequired: errorExample('FILE_REQUIRED', 'Se requiere adjuntar un archivo'),
      InvalidFileType: errorExample('INVALID_FILE_TYPE', 'Tipo de archivo no permitido'),
      FileTooLarge: errorExample('FILE_TOO_LARGE', 'El archivo supera el tamaño máximo'),
      InvalidMockQuantity: errorExample('INVALID_MOCK_QUANTITY', 'Cantidad de mocks inválida'),
      Forbidden: errorExample('FORBIDDEN', 'Endpoint interno deshabilitado o clave inválida'),
      InternalError: errorExample('INTERNAL_ERROR', 'Error interno del servidor'),
    },
  },
};
