import dotenv from 'dotenv';

dotenv.config({ quiet: true });

const toInt = (value, fallback) => {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const toBool = (value, fallback) => {
  if (value === undefined || value === '') return fallback;
  return ['true', '1', 'yes', 'on'].includes(String(value).toLowerCase());
};

const NODE_ENV = process.env.NODE_ENV || 'development';

// toda la config sale de acá, no usar process.env en otro lado
export const env = Object.freeze({
  NODE_ENV,
  isDev: NODE_ENV === 'development',
  isTest: NODE_ENV === 'test',
  isProd: NODE_ENV === 'production',

  APP_NAME: process.env.APP_NAME || 'ShipNow API',
  PORT: toInt(process.env.PORT, 8080),

  MONGO_URI: process.env.MONGO_URI || 'mongodb://localhost:27017/shipnow',
  MONGO_URI_TEST: process.env.MONGO_URI_TEST || '',

  LOG_LEVEL: process.env.LOG_LEVEL || (NODE_ENV === 'development' ? 'debug' : 'info'),
  LOG_DIR: process.env.LOG_DIR || 'logs',

  UPLOAD_DIR: process.env.UPLOAD_DIR || 'uploads',
  MAX_FILE_SIZE_MB: toInt(process.env.MAX_FILE_SIZE_MB, 5),
  MAX_FILES_PER_UPLOAD: toInt(process.env.MAX_FILES_PER_UPLOAD, 5),

  JSON_BODY_LIMIT: process.env.JSON_BODY_LIMIT || '100kb',
  PAGINATION_MAX_LIMIT: toInt(process.env.PAGINATION_MAX_LIMIT, 50),
  MOCKS_MAX_QTY: toInt(process.env.MOCKS_MAX_QTY, 500),

  RATE_LIMIT_WINDOW_MS: toInt(process.env.RATE_LIMIT_WINDOW_MS, 15 * 60 * 1000),
  RATE_LIMIT_MAX: toInt(process.env.RATE_LIMIT_MAX, 300),

  CORS_ORIGIN: process.env.CORS_ORIGIN || '*',
  BCRYPT_SALT_ROUNDS: toInt(process.env.BCRYPT_SALT_ROUNDS, 10),

  ENABLE_SWAGGER: toBool(process.env.ENABLE_SWAGGER, true),
  // mocks y loggerTest: por defecto apagados en produccion
  ENABLE_INTERNAL_ENDPOINTS: toBool(process.env.ENABLE_INTERNAL_ENDPOINTS, NODE_ENV !== 'production'),
  INTERNAL_API_KEY: process.env.INTERNAL_API_KEY || '',
});
