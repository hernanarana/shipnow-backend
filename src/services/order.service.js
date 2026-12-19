import { DELIVERY_STATUS, ORDER_PRIORITY, ORDER_STATUS } from '../constants/index.js';
import { deliveryRepository } from '../repositories/delivery.repository.js';
import { orderRepository } from '../repositories/order.repository.js';
import { NotFoundError, ValidationError } from '../utils/errors.js';
import { assertObjectId, parsePagination } from '../utils/validators.js';

const STATUSES = Object.values(ORDER_STATUS);
const PRIORITIES = Object.values(ORDER_PRIORITY);
const DELIVERY_STATUSES = Object.values(DELIVERY_STATUS);

export const orderService = {
  async list(query = {}) {
    const { page, limit } = parsePagination(query);
    const filter = {};
    if (query.status) {
      if (!STATUSES.includes(query.status)) throw new ValidationError(`status tiene que ser: ${STATUSES.join(', ')}`);
      filter.status = query.status;
    }
    if (query.priority) {
      if (!PRIORITIES.includes(query.priority)) throw new ValidationError(`priority tiene que ser: ${PRIORITIES.join(', ')}`);
      filter.priority = query.priority;
    }
    return orderRepository.getAll({ filter, page, limit });
  },

  async getById(id) {
    assertObjectId(id, 'oid');
    const order = await orderRepository.getById(id);
    if (!order) throw new NotFoundError('Pedido', id);
    return order;
  },

  async listDeliveries(query = {}) {
    const { page, limit } = parsePagination(query);
    const filter = {};
    if (query.status) {
      if (!DELIVERY_STATUSES.includes(query.status)) {
        throw new ValidationError(`status tiene que ser: ${DELIVERY_STATUSES.join(', ')}`);
      }
      filter.status = query.status;
    }
    return deliveryRepository.getAll({ filter, page, limit });
  },
};
