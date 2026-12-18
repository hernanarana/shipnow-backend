import mongoose from 'mongoose';
import multer from 'multer';
import { env } from '../config/env.js';
import {
  AppError,
  ConflictError,
  FileTooLargeError,
  PayloadTooLargeError,
  RouteNotFoundError,
  ValidationError,
} from '../utils/errors.js';
import { logger } from '../utils/logger.js';

// paso todos los errores (mongoose, multer, express) a AppError
const normalizeError = (err) => {
  if (err instanceof AppError) return err;

  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') return new FileTooLargeError(env.MAX_FILE_SIZE_MB);
    if (err.code === 'LIMIT_FILE_COUNT' || err.code === 'LIMIT_UNEXPECTED_FILE') {
      return new ValidationError(
        `Campo de archivo inesperado o cantidad de archivos excedida (máximo ${env.MAX_FILES_PER_UPLOAD})`,
        [{ field: err.field, code: err.code }],
      );
    }
    return new ValidationError(`Error en la carga del archivo: ${err.message}`, [{ code: err.code }]);
  }

  if (err instanceof mongoose.Error.CastError) {
    return new ValidationError(`Valor inválido para "${err.path}"`, [{ field: err.path, value: err.value }]);
  }

  if (err instanceof mongoose.Error.ValidationError) {
    const details = Object.values(err.errors).map((e) => ({ field: e.path, message: e.message }));
    return new ValidationError('Datos inválidos', details);
  }

  if (err?.code === 11000) {
    return new ConflictError('Ya existe un recurso con esos datos únicos', { fields: Object.keys(err.keyValue ?? {}) });
  }

  if (err?.type === 'entity.parse.failed') return new ValidationError('El cuerpo de la petición no es un JSON válido');
  if (err?.type === 'entity.too.large') return new PayloadTooLargeError();

  const internal = new AppError(env.isProd ? 'Error interno del servidor' : err?.message || 'Error interno del servidor');
  internal.isOperational = false;
  return internal;
};

export const notFoundHandler = (req, _res, next) => {
  next(new RouteNotFoundError(req.method, req.originalUrl));
};

export const errorHandler = (err, req, res, next) => {
  const error = normalizeError(err);
  const meta = { method: req.method, url: req.originalUrl, statusCode: error.statusCode, code: error.code };

  if (error.statusCode >= 500) {
    logger.error(err?.message ?? 'Error desconocido', { ...meta, stack: err?.stack });
  } else {
    logger.warning(error.message, meta);
  }

  if (res.headersSent) return next(err);

  return res.status(error.statusCode).json({
    status: 'error',
    error: {
      code: error.code,
      message: error.message,
      ...(error.details !== undefined && { details: error.details }),
    },
    path: req.originalUrl,
    timestamp: new Date().toISOString(),
  });
};
