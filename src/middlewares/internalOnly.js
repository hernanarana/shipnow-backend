import crypto from 'node:crypto';
import { env } from '../config/env.js';
import { ForbiddenError } from '../utils/errors.js';

const safeEqual = (a, b) => {
  const bufA = Buffer.from(String(a));
  const bufB = Buffer.from(String(b));
  return bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB);
};

// para mocks y loggerTest. si hay INTERNAL_API_KEY pide el header x-internal-key
export const internalOnly = (req, _res, next) => {
  if (!env.ENABLE_INTERNAL_ENDPOINTS) {
    return next(new ForbiddenError('Endpoint interno deshabilitado en este entorno'));
  }
  if (env.INTERNAL_API_KEY && !safeEqual(req.get('x-internal-key') ?? '', env.INTERNAL_API_KEY)) {
    return next(new ForbiddenError('Falta el header x-internal-key o es inválido'));
  }
  return next();
};
