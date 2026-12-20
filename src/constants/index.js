export const USER_ROLES = Object.freeze({
  ADMIN: 'admin',
  USER: 'user',
  COURIER: 'courier',
});

export const PRODUCT_STATUS = Object.freeze({
  AVAILABLE: 'available',
  OUT_OF_STOCK: 'out_of_stock',
  DISCONTINUED: 'discontinued',
});

export const PRODUCT_CATEGORIES = Object.freeze({
  PACKAGING: 'packaging',
  ELECTRONICS: 'electronics',
  CLOTHING: 'clothing',
  HOME: 'home',
  OTHER: 'other',
});

export const ORDER_STATUS = Object.freeze({
  PENDING: 'pending',
  PREPARING: 'preparing',
  IN_TRANSIT: 'in_transit',
  DELIVERED: 'delivered',
  CANCELLED: 'cancelled',
});

export const ORDER_PRIORITY = Object.freeze({
  LOW: 'low',
  NORMAL: 'normal',
  HIGH: 'high',
  URGENT: 'urgent',
});

export const DELIVERY_STATUS = Object.freeze({
  PENDING: 'pending',
  ASSIGNED: 'assigned',
  IN_PROGRESS: 'in_progress',
  COMPLETED: 'completed',
  FAILED: 'failed',
});

// a que estado puede pasar cada pedido
export const ORDER_TRANSITIONS = Object.freeze({
  [ORDER_STATUS.PENDING]: [ORDER_STATUS.PREPARING, ORDER_STATUS.CANCELLED],
  [ORDER_STATUS.PREPARING]: [ORDER_STATUS.IN_TRANSIT, ORDER_STATUS.CANCELLED],
  [ORDER_STATUS.IN_TRANSIT]: [ORDER_STATUS.DELIVERED],
  [ORDER_STATUS.DELIVERED]: [],
  [ORDER_STATUS.CANCELLED]: [],
});

// un envio se puede editar (direccion o prioridad) solo antes de salir
export const ORDER_EDITABLE_STATUSES = Object.freeze([ORDER_STATUS.PENDING, ORDER_STATUS.PREPARING]);

// y se puede borrar si no arranco o si ya se cancelo
export const ORDER_DELETABLE_STATUSES = Object.freeze([ORDER_STATUS.PENDING, ORDER_STATUS.CANCELLED]);

// codigo de seguimiento: PED- y 8 letras o numeros
export const ORDER_CODE_PATTERN = /^PED-[A-Z0-9]{8}$/;

// que estado de entrega corresponde a cada estado de pedido (lo uso en los mocks)
export const DELIVERY_STATUS_BY_ORDER = Object.freeze({
  [ORDER_STATUS.PENDING]: DELIVERY_STATUS.PENDING,
  [ORDER_STATUS.PREPARING]: DELIVERY_STATUS.ASSIGNED,
  [ORDER_STATUS.IN_TRANSIT]: DELIVERY_STATUS.IN_PROGRESS,
  [ORDER_STATUS.DELIVERED]: DELIVERY_STATUS.COMPLETED,
  [ORDER_STATUS.CANCELLED]: DELIVERY_STATUS.FAILED,
});

// nombres de las colecciones que se pueden cargar con /api/mocks/seed
export const MOCK_TYPES = Object.freeze({
  USERS: 'users',
  COURIERS: 'couriers',
  ORDERS: 'orders',
});

export const MOCKS = Object.freeze({
  DEFAULT_QTY: 10,
  MAX_QTY: 200,
  PASSWORD: 'coder123',
});

// tipos de documento que puede cargar un usuario
export const DOCUMENT_TYPES = Object.freeze({
  IDENTIFICATION: 'identification',
  ADDRESS_PROOF: 'address_proof',
  DRIVER_LICENSE: 'driver_license',
});

// comprobante asociado a una entrega
export const RECEIPT_TYPE = 'delivery_receipt';

// subcarpeta de uploads/ donde va cada tipo
export const UPLOAD_FOLDERS = Object.freeze({
  [DOCUMENT_TYPES.IDENTIFICATION]: 'user-documents',
  [DOCUMENT_TYPES.ADDRESS_PROOF]: 'user-documents',
  [DOCUMENT_TYPES.DRIVER_LICENSE]: 'licenses',
  [RECEIPT_TYPE]: 'delivery-receipts',
  TMP: 'tmp',
});

// tipos de archivo aceptados (mimetype -> extensiones validas)
export const ALLOWED_FILE_TYPES = Object.freeze({
  'application/pdf': ['.pdf'],
  'image/jpeg': ['.jpg', '.jpeg'],
  'image/png': ['.png'],
});

// nombre del campo del formulario donde tiene que venir el archivo
export const FILE_FIELD = 'file';

// tope de archivos por entidad, para que uploads/ no crezca sin control
export const UPLOAD_LIMITS = Object.freeze({
  MAX_DOCUMENTS_PER_USER: 10,
  MAX_RECEIPTS_PER_DELIVERY: 5,
});

// estados de entrega en los que se puede adjuntar un comprobante
export const RECEIPT_ALLOWED_STATUSES = Object.freeze([DELIVERY_STATUS.IN_PROGRESS, DELIVERY_STATUS.COMPLETED]);

export const PAGINATION = Object.freeze({
  DEFAULT_LIMIT: 10,
  MAX_LIMIT: 50,
});
