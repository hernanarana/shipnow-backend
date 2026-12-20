import mongoose from 'mongoose';
import multer from 'multer';
import { config } from '../config/env.config.js';
import { logger } from '../config/logger.js';
import { FILE_FIELD } from '../constants/index.js';
import { AppError, FileTooLargeError, RouteNotFoundError, UnexpectedFileFieldError } from '../errors/index.js';

// cualquier error (propio, de mongoose o de express) termina siendo un AppError
const toAppError = (err) => {
  if (err instanceof AppError) return err;

  // errores de carga de archivos que tira multer
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') return new FileTooLargeError(config.uploadMaxMb);
    if (err.code === 'LIMIT_UNEXPECTED_FILE' || err.code === 'LIMIT_FILE_COUNT') {
      return new UnexpectedFileFieldError(err.field ?? 'desconocido', FILE_FIELD);
    }
    return new AppError('VALIDATION_ERROR', `Error en la carga del archivo: ${err.message}`, { code: err.code });
  }

  if (err instanceof mongoose.Error.ValidationError) {
    const details = Object.values(err.errors).map((e) => ({ field: e.path, message: e.message }));
    return new AppError('VALIDATION_ERROR', undefined, details);
  }
  if (err instanceof mongoose.Error.CastError) {
    return new AppError('INVALID_ID', `Valor inválido para "${err.path}"`, { field: err.path, value: err.value });
  }
  if (err?.code === 11000) {
    return new AppError('DUPLICATE_KEY', undefined, { fields: Object.keys(err.keyValue ?? {}) });
  }
  // se cayo o no responde mongo (el nombre del error cambia segun el driver)
  if (
    /ServerSelection|Network|Topology|NotConnected|ClientClosed/i.test(err?.name ?? '') ||
    /ECONNREFUSED|buffering timed out|topology|not connected|client was closed/i.test(err?.message ?? '')
  ) {
    return new AppError('DATABASE_UNAVAILABLE');
  }
  if (err?.type === 'entity.parse.failed') return new AppError('INVALID_JSON');
  if (err?.type === 'entity.too.large') return new AppError('PAYLOAD_TOO_LARGE');

  // si no se reconocio el error pero la base no esta conectada, casi seguro viene de ahi
  if (mongoose.connection.readyState !== 1) return new AppError('DATABASE_UNAVAILABLE');

  const internal = new AppError('INTERNAL_ERROR', config.isDev ? err?.message : undefined);
  internal.unexpected = true;
  return internal;
};

export const notFound = (req, _res, next) => next(new RouteNotFoundError(req.method, req.originalUrl));

// unico lugar donde se arma la respuesta de error
export const errorHandler = (err, req, res, next) => {
  const error = toAppError(err);

  // errores esperados (del negocio) -> warning; errores del servidor -> error con el stack
  const where = `${req.method} ${req.originalUrl}`;
  if (error.statusCode >= 500) {
    logger.error(`${error.code} en ${where}: ${err?.message ?? error.message}`, { stack: err?.stack });
  } else {
    logger.warning(`${error.code} en ${where}: ${error.message}`);
  }

  res.status(error.statusCode).json({
    status: 'error',
    error: {
      code: error.code,
      message: error.message,
      ...(error.details !== undefined && { details: error.details }),
    },
    method: req.method,
    path: req.originalUrl,
    timestamp: new Date().toISOString(),
  });
};
