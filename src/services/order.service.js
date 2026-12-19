import {
  DELIVERY_STATUS,
  DELIVERY_STATUS_BY_ORDER,
  ORDER_PRIORITY,
  ORDER_STATUS,
  ORDER_TRANSITIONS,
} from '../constants/index.js';
import { InvalidStateError, OrderNotFoundError, ValidationError } from '../errors/index.js';
import { deliveryRepository } from '../repositories/delivery.repository.js';
import { orderRepository } from '../repositories/order.repository.js';
import { assertObjectId, parsePagination } from '../utils/validators.js';

const STATUSES = Object.values(ORDER_STATUS);
const PRIORITIES = Object.values(ORDER_PRIORITY);
const DELIVERY_STATUSES = Object.values(DELIVERY_STATUS);

const assertIn = (value, list, field) => {
  if (!list.includes(value)) throw new ValidationError(`${field} tiene que ser: ${list.join(', ')}`, { field, value });
};

export const orderService = {
  async list(query = {}) {
    const { page, limit } = parsePagination(query);
    const filter = {};
    if (query.status !== undefined) {
      assertIn(query.status, STATUSES, 'status');
      filter.status = query.status;
    }
    if (query.priority !== undefined) {
      assertIn(query.priority, PRIORITIES, 'priority');
      filter.priority = query.priority;
    }
    return orderRepository.getAll({ filter, page, limit });
  },

  async getById(id) {
    assertObjectId(id, 'oid');
    const order = await orderRepository.getById(id);
    if (!order) throw new OrderNotFoundError(id);
    return order;
  },

  async changeStatus(id, { status } = {}) {
    assertIn(status, STATUSES, 'status');
    const order = await this.getById(id);
    const allowed = ORDER_TRANSITIONS[order.status];
    if (!allowed.includes(status)) {
      throw new InvalidStateError(`Un pedido "${order.status}" no puede pasar a "${status}"`, {
        currentStatus: order.status,
        allowed,
      });
    }
    const updated = await orderRepository.updateStatus(id, order.status, status);
    if (!updated) throw new InvalidStateError('El pedido cambió de estado mientras se actualizaba');

    // la entrega acompaña al pedido
    const deliveryStatus = DELIVERY_STATUS_BY_ORDER[status];
    await deliveryRepository.updateStatusByOrder(id, deliveryStatus, deliveryStatus === DELIVERY_STATUS.COMPLETED ? { deliveredAt: new Date() } : {});
    return updated;
  },

  async listDeliveries(query = {}) {
    const { page, limit } = parsePagination(query);
    const filter = {};
    if (query.status !== undefined) {
      assertIn(query.status, DELIVERY_STATUSES, 'status');
      filter.status = query.status;
    }
    return deliveryRepository.getAll({ filter, page, limit });
  },
};
