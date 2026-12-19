import mongoose from 'mongoose';
import { PAGINATION } from '../constants/index.js';
import { ValidationError } from './errors.js';

export const assertObjectId = (id, name = 'id') => {
  if (!mongoose.Types.ObjectId.isValid(id) || !/^[a-f\d]{24}$/i.test(id)) {
    throw new ValidationError(`"${name}" no es un id válido`);
  }
};

export const parsePagination = ({ page, limit } = {}) => {
  const p = Number.parseInt(page ?? 1, 10);
  const l = Number.parseInt(limit ?? PAGINATION.DEFAULT_LIMIT, 10);
  if (!Number.isInteger(p) || p < 1 || !Number.isInteger(l) || l < 1) {
    throw new ValidationError('page y limit tienen que ser enteros mayores a 0');
  }
  return { page: p, limit: Math.min(l, PAGINATION.MAX_LIMIT) };
};

export const isNonEmptyString = (v) => typeof v === 'string' && v.trim().length > 0;

export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
