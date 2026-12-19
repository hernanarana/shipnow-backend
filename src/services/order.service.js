import crypto from 'node:crypto';
import { logger } from '../config/logger.js';
import {
  DELIVERY_STATUS,
  DELIVERY_STATUS_BY_ORDER,
  ORDER_PRIORITY,
  ORDER_STATUS,
  ORDER_TRANSITIONS,
  PRODUCT_STATUS,
  USER_ROLES,
} from '../constants/index.js';
import {
  InvalidStateError,
  OrderNotFoundError,
  ProductNotFoundError,
  UserNotFoundError,
  ValidationError,
} from '../errors/index.js';
import { deliveryRepository } from '../repositories/delivery.repository.js';
import { orderRepository } from '../repositories/order.repository.js';
import { productRepository } from '../repositories/product.repository.js';
import { userRepository } from '../repositories/user.repository.js';
import { assertObjectId, isNonEmptyString, parsePagination } from '../utils/validators.js';

const STATUSES = Object.values(ORDER_STATUS);
const PRIORITIES = Object.values(ORDER_PRIORITY);
const DELIVERY_STATUSES = Object.values(DELIVERY_STATUS);

const assertIn = (value, list, field) => {
  if (!list.includes(value)) throw new ValidationError(`${field} tiene que ser: ${list.join(', ')}`, { field, value });
};

const validateNewOrder = ({ customerId, items, shippingAddress, priority }) => {
  const errors = [];
  if (!Array.isArray(items) || !items.length) errors.push('items tiene que tener al menos un producto');
  else {
    items.forEach((item, i) => {
      if (!item || typeof item.productId !== 'string') errors.push(`items[${i}].productId es obligatorio`);
      if (!Number.isInteger(item?.quantity) || item.quantity < 1) errors.push(`items[${i}].quantity tiene que ser un entero mayor a 0`);
    });
  }
  const a = shippingAddress;
  if (!a || !isNonEmptyString(a.street) || !isNonEmptyString(a.city) || !isNonEmptyString(a.postalCode)) {
    errors.push('shippingAddress necesita street, city y postalCode');
  }
  if (priority !== undefined && !PRIORITIES.includes(priority)) errors.push(`priority tiene que ser: ${PRIORITIES.join(', ')}`);
  if (customerId === undefined) errors.push('customerId es obligatorio');
  if (errors.length) throw new ValidationError('Datos de pedido inválidos', errors);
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

  async create(data = {}) {
    validateNewOrder(data);
    assertObjectId(data.customerId, 'customerId');

    const customer = await userRepository.getById(data.customerId);
    if (!customer) throw new UserNotFoundError(data.customerId);
    if (customer.role !== USER_ROLES.USER) {
      throw new ValidationError(`El cliente tiene que tener rol "${USER_ROLES.USER}"`, { role: customer.role });
    }

    // reviso todos los productos antes de tocar el stock
    const lines = [];
    for (const item of data.items) {
      assertObjectId(item.productId, 'productId');
      const product = await productRepository.getById(item.productId);
      if (!product) throw new ProductNotFoundError(item.productId);
      if (product.status === PRODUCT_STATUS.DISCONTINUED || product.stock < item.quantity) {
        throw new InvalidStateError(`No hay stock suficiente de ${product.code}`, {
          productId: item.productId,
          requested: item.quantity,
          available: product.stock,
        });
      }
      lines.push({ product, quantity: item.quantity });
    }

    for (const { product, quantity } of lines) {
      const updated = await productRepository.decrementStock(product._id, quantity);
      if (!updated) throw new InvalidStateError(`El stock de ${product.code} cambió, volvé a intentar`);
      if (updated.stock === 0) {
        await productRepository.update(product._id, { status: PRODUCT_STATUS.OUT_OF_STOCK });
        logger.warning(`El producto ${product.code} se quedó sin stock`);
      }
    }

    const items = lines.map(({ product, quantity }) => ({
      product: product._id,
      title: product.title,
      quantity,
      unitPrice: product.price,
    }));
    const total = Math.round(items.reduce((acc, i) => acc + i.quantity * i.unitPrice, 0) * 100) / 100;
    const code = `PED-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

    const order = await orderRepository.create({
      code,
      customer: customer._id,
      items,
      total,
      priority: data.priority ?? ORDER_PRIORITY.NORMAL,
      status: ORDER_STATUS.PENDING,
      shippingAddress: data.shippingAddress,
    });
    await deliveryRepository.create({ order: order._id, courier: null, status: DELIVERY_STATUS.PENDING });

    logger.info(`Pedido ${code} creado para ${customer.email} (total $${total}, prioridad ${order.priority})`);
    logger.warning(`Pedido ${code} sin repartidor asignado`);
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
    const delivery = await deliveryRepository.updateStatusByOrder(
      id,
      deliveryStatus,
      deliveryStatus === DELIVERY_STATUS.COMPLETED ? { deliveredAt: new Date() } : {},
    );
    logger.info(`Pedido ${order.code}: ${order.status} -> ${status}`);
    if (status === ORDER_STATUS.IN_TRANSIT && !delivery?.courier) {
      logger.warning(`Pedido ${order.code} salió en camino sin repartidor asignado`);
    }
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
