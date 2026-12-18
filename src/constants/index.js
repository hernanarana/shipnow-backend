export const USER_ROLES = Object.freeze({
  USER: 'user',
  COURIER: 'courier',
  ADMIN: 'admin',
});

export const SHIPMENT_STATUS = Object.freeze({
  PENDING: 'pending',
  IN_TRANSIT: 'in_transit',
  OUT_FOR_DELIVERY: 'out_for_delivery',
  DELIVERED: 'delivered',
  CANCELLED: 'cancelled',
  RETURNED: 'returned',
});

// a que estado puede pasar cada uno
export const SHIPMENT_TRANSITIONS = Object.freeze({
  [SHIPMENT_STATUS.PENDING]: [SHIPMENT_STATUS.IN_TRANSIT, SHIPMENT_STATUS.CANCELLED],
  [SHIPMENT_STATUS.IN_TRANSIT]: [SHIPMENT_STATUS.OUT_FOR_DELIVERY, SHIPMENT_STATUS.RETURNED],
  [SHIPMENT_STATUS.OUT_FOR_DELIVERY]: [
    SHIPMENT_STATUS.DELIVERED,
    SHIPMENT_STATUS.IN_TRANSIT,
    SHIPMENT_STATUS.RETURNED,
  ],
  [SHIPMENT_STATUS.DELIVERED]: [],
  [SHIPMENT_STATUS.CANCELLED]: [],
  [SHIPMENT_STATUS.RETURNED]: [],
});

// lo uso en los mocks para armar el historial
export const SHIPMENT_STATUS_PATHS = Object.freeze({
  [SHIPMENT_STATUS.PENDING]: [SHIPMENT_STATUS.PENDING],
  [SHIPMENT_STATUS.IN_TRANSIT]: [SHIPMENT_STATUS.PENDING, SHIPMENT_STATUS.IN_TRANSIT],
  [SHIPMENT_STATUS.OUT_FOR_DELIVERY]: [
    SHIPMENT_STATUS.PENDING,
    SHIPMENT_STATUS.IN_TRANSIT,
    SHIPMENT_STATUS.OUT_FOR_DELIVERY,
  ],
  [SHIPMENT_STATUS.DELIVERED]: [
    SHIPMENT_STATUS.PENDING,
    SHIPMENT_STATUS.IN_TRANSIT,
    SHIPMENT_STATUS.OUT_FOR_DELIVERY,
    SHIPMENT_STATUS.DELIVERED,
  ],
  [SHIPMENT_STATUS.CANCELLED]: [SHIPMENT_STATUS.PENDING, SHIPMENT_STATUS.CANCELLED],
  [SHIPMENT_STATUS.RETURNED]: [
    SHIPMENT_STATUS.PENDING,
    SHIPMENT_STATUS.IN_TRANSIT,
    SHIPMENT_STATUS.RETURNED,
  ],
});

export const ACTIVE_SHIPMENT_STATUSES = Object.freeze([
  SHIPMENT_STATUS.PENDING,
  SHIPMENT_STATUS.IN_TRANSIT,
  SHIPMENT_STATUS.OUT_FOR_DELIVERY,
]);

export const DELETABLE_SHIPMENT_STATUSES = Object.freeze([
  SHIPMENT_STATUS.PENDING,
  SHIPMENT_STATUS.CANCELLED,
]);

export const SERVICE_TYPES = Object.freeze({
  STANDARD: 'standard',
  EXPRESS: 'express',
  SAME_DAY: 'same_day',
});

// precios en pesos
export const PRICING = Object.freeze({
  [SERVICE_TYPES.STANDARD]: { base: 3500, perKg: 900, days: 5 },
  [SERVICE_TYPES.EXPRESS]: { base: 6000, perKg: 1300, days: 2 },
  [SERVICE_TYPES.SAME_DAY]: { base: 9500, perKg: 1800, days: 0 },
});

export const PACKAGE_LIMITS = Object.freeze({
  MIN_WEIGHT_KG: 0.01,
  MAX_WEIGHT_KG: 70,
  MAX_DIMENSION_CM: 200,
});

export const DELIVERY_STATUS = Object.freeze({
  SCHEDULED: 'scheduled',
  COMPLETED: 'completed',
  FAILED: 'failed',
});

export const FILE_CATEGORIES = Object.freeze({
  DOCUMENT: 'document',
  RECEIPT: 'receipt',
  PROOF: 'proof',
});

export const UPLOAD_SUBDIRS = Object.freeze({
  [FILE_CATEGORIES.DOCUMENT]: 'documents',
  [FILE_CATEGORIES.RECEIPT]: 'receipts',
  [FILE_CATEGORIES.PROOF]: 'proofs',
});

export const ALLOWED_FILE_TYPES = Object.freeze({
  'application/pdf': ['.pdf'],
  'image/jpeg': ['.jpg', '.jpeg'],
  'image/png': ['.png'],
  'image/webp': ['.webp'],
});

export const PAGINATION = Object.freeze({
  DEFAULT_PAGE: 1,
  DEFAULT_LIMIT: 10,
});

export const MOCKS = Object.freeze({
  DEFAULT_USERS_QTY: 50,
  DEFAULT_SHIPMENTS_QTY: 20,
  DEFAULT_PASSWORD: 'coder123',
});

export const TRACKING_PREFIX = 'SN';

export const AR_PROVINCES = Object.freeze([
  'Buenos Aires',
  'CABA',
  'Córdoba',
  'Santa Fe',
  'Mendoza',
  'Tucumán',
  'Entre Ríos',
  'Salta',
  'Neuquén',
  'Chubut',
]);
