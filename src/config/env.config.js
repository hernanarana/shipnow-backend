import dotenv from 'dotenv';

// en los tests se usa .env.test, asi nunca se toca la base de desarrollo
dotenv.config({ path: process.env.NODE_ENV === 'test' ? '.env.test' : '.env', quiet: true });

// variables sin las que la app no puede arrancar
const REQUIRED = ['PORT', 'MONGODB_URI', 'NODE_ENV'];
const VALID_ENVS = ['development', 'production', 'test'];
const LOG_LEVELS = ['fatal', 'error', 'warning', 'info', 'http', 'debug'];

// junto los problemas en vez de cortar enseguida, asi el logger puede registrarlos como fatal
const problems = [];

const missing = REQUIRED.filter((key) => !process.env[key] || !process.env[key].trim());
if (missing.length) {
  problems.push(`Faltan variables de entorno obligatorias: ${missing.join(', ')}. Copiá .env.example a .env y completalas.`);
}
if (process.env.NODE_ENV && !VALID_ENVS.includes(process.env.NODE_ENV)) {
  problems.push(`NODE_ENV inválido: "${process.env.NODE_ENV}". Valores posibles: ${VALID_ENVS.join(', ')}`);
}
const port = Number(process.env.PORT);
if (process.env.PORT && (!Number.isInteger(port) || port <= 0)) {
  problems.push(`PORT inválido: "${process.env.PORT}". Tiene que ser un número entero`);
}
const BOOL_VARS = ['ENABLE_INTERNAL_ENDPOINTS', 'ENABLE_SWAGGER'];
for (const key of BOOL_VARS) {
  if (process.env[key] && !['true', 'false'].includes(process.env[key])) {
    problems.push(`${key} tiene que ser "true" o "false" (llegó "${process.env[key]}")`);
  }
}
if (process.env.PUBLIC_URL && !/^https?:\/\/[^\s]+$/.test(process.env.PUBLIC_URL)) {
  problems.push(`PUBLIC_URL tiene que ser una URL http(s) (llegó "${process.env.PUBLIC_URL}")`);
}
if (process.env.LOG_LEVEL && !LOG_LEVELS.includes(process.env.LOG_LEVEL)) {
  problems.push(`LOG_LEVEL inválido: "${process.env.LOG_LEVEL}". Valores posibles: ${LOG_LEVELS.join(', ')}`);
}

const nodeEnv = process.env.NODE_ENV;
const isProd = nodeEnv === 'production';
const bool = (value, fallback) => (value === undefined || value === '' ? fallback : value === 'true');

// es el unico lugar donde se lee process.env
export const config = Object.freeze({
  port,
  mongodbUri: process.env.MONGODB_URI,
  nodeEnv,
  isDev: nodeEnv === 'development',
  isProd,
  isTest: nodeEnv === 'test',
  bcryptRounds: 10,
  // en produccion se loguea desde info; en desarrollo desde debug
  logLevel: process.env.LOG_LEVEL || (isProd ? 'info' : 'debug'),
  logDir: process.env.LOG_DIR || 'logs',
  // carpeta raiz de los archivos subidos y tamaño maximo por archivo
  uploadDir: process.env.UPLOAD_DIR || 'uploads',
  uploadMaxMb: Number(process.env.UPLOAD_MAX_MB) > 0 ? Number(process.env.UPLOAD_MAX_MB) : 5,
  // URL publica de la API (la usa Swagger); en local es http://localhost:PORT
  publicUrl: process.env.PUBLIC_URL || `http://localhost:${port}`,
  // origenes permitidos para CORS, separados por coma ("*" = cualquiera)
  corsOrigin: process.env.CORS_ORIGIN || '*',
  jsonBodyLimit: '100kb',
  // mocks y loggerTest: apagados en produccion salvo que se habiliten a proposito
  enableInternalEndpoints: bool(process.env.ENABLE_INTERNAL_ENDPOINTS, !isProd),
  // swagger queda prendido salvo que se apague (sirve para que el cliente conozca la API)
  enableSwagger: bool(process.env.ENABLE_SWAGGER, true),
});

// se llama al arrancar el servidor: si falta algo, la app no arranca
export const assertValidEnv = () => {
  if (problems.length) throw new Error(problems.join(' | '));
};
