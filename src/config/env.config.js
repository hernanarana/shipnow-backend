import dotenv from 'dotenv';

dotenv.config({ quiet: true });

// variables sin las que la app no puede arrancar
const REQUIRED = ['PORT', 'MONGODB_URI', 'NODE_ENV'];
const VALID_ENVS = ['development', 'production', 'test'];

const missing = REQUIRED.filter((key) => !process.env[key] || !process.env[key].trim());
if (missing.length) {
  throw new Error(
    `Faltan variables de entorno obligatorias: ${missing.join(', ')}. ` +
      'Copiá .env.example a .env y completalas.',
  );
}

if (!VALID_ENVS.includes(process.env.NODE_ENV)) {
  throw new Error(`NODE_ENV inválido: "${process.env.NODE_ENV}". Valores posibles: ${VALID_ENVS.join(', ')}`);
}

const port = Number(process.env.PORT);
if (!Number.isInteger(port) || port <= 0) {
  throw new Error(`PORT inválido: "${process.env.PORT}". Tiene que ser un número entero`);
}

// es el unico lugar donde se lee process.env
export const config = Object.freeze({
  port,
  mongodbUri: process.env.MONGODB_URI,
  nodeEnv: process.env.NODE_ENV,
  isDev: process.env.NODE_ENV === 'development',
  bcryptRounds: 10,
});
