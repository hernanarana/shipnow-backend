import { logger } from '../config/logger.js';
import { PRODUCT_CATEGORIES, PRODUCT_STATUS } from '../constants/index.js';
import { productRepository } from '../repositories/product.repository.js';
import { DuplicateProductCodeError, ProductNotFoundError, ValidationError } from '../errors/index.js';
import { assertObjectId, isNonEmptyString, parsePagination } from '../utils/validators.js';

const CATEGORIES = Object.values(PRODUCT_CATEGORIES);
const STATUSES = Object.values(PRODUCT_STATUS);
const EDITABLE = ['title', 'description', 'code', 'price', 'stock', 'weightKg', 'category', 'status'];

const validate = (data, { partial = false } = {}) => {
  const errors = [];
  const has = (k) => data[k] !== undefined;
  if (!partial || has('title')) if (!isNonEmptyString(data.title)) errors.push('title es obligatorio');
  if (!partial || has('code')) if (!isNonEmptyString(data.code)) errors.push('code es obligatorio');
  if (!partial || has('price')) if (typeof data.price !== 'number' || data.price < 0) errors.push('price tiene que ser un número >= 0');
  if (has('stock') && (!Number.isInteger(data.stock) || data.stock < 0)) errors.push('stock tiene que ser un entero >= 0');
  if (has('weightKg') && (typeof data.weightKg !== 'number' || data.weightKg < 0)) errors.push('weightKg tiene que ser un número >= 0');
  if (has('category') && !CATEGORIES.includes(data.category)) errors.push(`category tiene que ser: ${CATEGORIES.join(', ')}`);
  if (has('status') && !STATUSES.includes(data.status)) errors.push(`status tiene que ser: ${STATUSES.join(', ')}`);
  if (errors.length) throw new ValidationError('Datos de producto inválidos', errors);
};

// el estado depende del stock, salvo que este discontinuado
const resolveStatus = (stock, currentStatus) => {
  if (currentStatus === PRODUCT_STATUS.DISCONTINUED) return currentStatus;
  return stock > 0 ? PRODUCT_STATUS.AVAILABLE : PRODUCT_STATUS.OUT_OF_STOCK;
};

export const productService = {
  // por defecto solo muestra los que tienen stock; con ?all=true muestra todos
  async list(query = {}) {
    const { page, limit } = parsePagination(query);
    const filter = {};
    if (query.all !== 'true') filter.stock = { $gt: 0 };
    if (query.category) {
      if (!CATEGORIES.includes(query.category)) throw new ValidationError(`category tiene que ser: ${CATEGORIES.join(', ')}`);
      filter.category = query.category;
    }
    return productRepository.getAll({ filter, page, limit, includeDiscontinued: query.all === 'true' });
  },

  async getById(id) {
    assertObjectId(id, 'pid');
    const product = await productRepository.getById(id);
    if (!product) throw new ProductNotFoundError(id);
    return product;
  },

  async create(data = {}) {
    validate(data);
    if (await productRepository.existsByCode(data.code)) throw new DuplicateProductCodeError(data.code);
    const stock = data.stock ?? 0;
    const product = await productRepository.create({ ...data, stock, status: resolveStatus(stock, data.status) });
    logger.info(`Producto creado: ${product.code} (stock ${product.stock})`);
    return product;
  },

  async update(id, data = {}) {
    const current = await this.getById(id);
    const changes = Object.fromEntries(Object.entries(data).filter(([k]) => EDITABLE.includes(k)));
    if (!Object.keys(changes).length) throw new ValidationError(`Mandá al menos uno de: ${EDITABLE.join(', ')}`);
    validate(changes, { partial: true });
    if (changes.code && (await productRepository.existsByCode(changes.code, id))) {
      throw new DuplicateProductCodeError(changes.code);
    }
    const stock = changes.stock ?? current.stock;
    changes.status = resolveStatus(stock, changes.status ?? current.status);
    return productRepository.update(id, changes);
  },

  async remove(id) {
    const product = await this.getById(id);
    await productRepository.delete(id);
    return { _id: product._id, code: product.code };
  },
};
