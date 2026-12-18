import mongoose from 'mongoose';
import { PAGINATION } from '../constants/index.js';
import { env } from '../config/env.js';
import { ValidationError } from './errors.js';

export const isObjectId = (value) =>
  typeof value === 'string' && mongoose.Types.ObjectId.isValid(value) && /^[a-f\d]{24}$/i.test(value);

export const assertObjectId = (value, field = 'id') => {
  if (!isObjectId(value)) {
    throw new ValidationError(`El parámetro "${field}" no es un ObjectId válido`, [{ field, value }]);
  }
};

export const isNonEmptyString = (value) => typeof value === 'string' && value.trim().length > 0;

export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const isPositiveNumber = (value) => typeof value === 'number' && Number.isFinite(value) && value > 0;

export class Validator {
  constructor() {
    this.errors = [];
  }

  check(condition, field, message) {
    if (!condition) this.errors.push({ field, message });
    return this;
  }

  throwIfInvalid(message = 'Datos inválidos') {
    if (this.errors.length) throw new ValidationError(message, this.errors);
  }
}

// tope de limit para no devolver miles de docs
export const parsePagination = ({ page, limit } = {}) => {
  const p = Number.parseInt(page ?? PAGINATION.DEFAULT_PAGE, 10);
  const l = Number.parseInt(limit ?? PAGINATION.DEFAULT_LIMIT, 10);
  const v = new Validator()
    .check(Number.isInteger(p) && p >= 1, 'page', 'page debe ser un entero mayor o igual a 1')
    .check(Number.isInteger(l) && l >= 1, 'limit', 'limit debe ser un entero mayor o igual a 1');
  v.throwIfInvalid('Parámetros de paginación inválidos');
  return { page: p, limit: Math.min(l, env.PAGINATION_MAX_LIMIT) };
};
