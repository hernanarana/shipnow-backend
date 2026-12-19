import mongoose from 'mongoose';
import { config } from '../config/env.config.js';
import { AppError } from '../utils/errors.js';

export const notFound = (req, res) => {
  res.status(404).json({ status: 'error', error: `Ruta ${req.method} ${req.originalUrl} no encontrada` });
};

export const errorHandler = (err, req, res, next) => {
  let status = err instanceof AppError ? err.statusCode : 500;
  let message = err.message;

  if (err instanceof mongoose.Error.ValidationError || err instanceof mongoose.Error.CastError) status = 400;
  if (err?.type === 'entity.parse.failed') {
    status = 400;
    message = 'El body no es un JSON válido';
  }
  if (status === 500) {
    console.error(err);
    if (!config.isDev) message = 'Error interno del servidor';
  }

  res.status(status).json({ status: 'error', error: message, ...(err.details && { details: err.details }) });
};
