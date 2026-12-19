import mongoose from 'mongoose';
import { PAGINATION } from '../constants/index.js';
import { InvalidIdError, InvalidPaginationError } from '../errors/index.js';

export const assertObjectId = (id, name = 'id') => {
  if (!mongoose.Types.ObjectId.isValid(id) || !/^[a-f\d]{24}$/i.test(id)) {
    throw new InvalidIdError(name, id);
  }
};

export const parsePagination = ({ page, limit } = {}) => {
  const p = Number.parseInt(page ?? 1, 10);
  const l = Number.parseInt(limit ?? PAGINATION.DEFAULT_LIMIT, 10);
  if (!Number.isInteger(p) || p < 1 || !Number.isInteger(l) || l < 1) {
    throw new InvalidPaginationError({ page, limit });
  }
  return { page: p, limit: Math.min(l, PAGINATION.MAX_LIMIT) };
};

export const isNonEmptyString = (v) => typeof v === 'string' && v.trim().length > 0;

export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
