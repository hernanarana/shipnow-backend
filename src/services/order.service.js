import crypto from 'node:crypto';
import { logger } from '../config/logger.js';
import {
  DELIVERY_STATUS,
  DELIVERY_STATUS_BY_ORDER,
  ORDER_CODE_PATTERN,
  ORDER_DELETABLE_STATUSES,
  ORDER_EDITABLE_STATUSES,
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
  TrackingCodeNotFoundError,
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

const isValidAddress = (a) =>
  a && typeof a === 'object' && isNonEmptyString(a.street) && isNonEmptyString(a.city) && isNonEmptyString(a.postalCode);

// en la edicion solo se aceptan la direccion y la prioridad
const EDITABLE_FIELDS = ['shippingAddress', 'priority'];

const validateOrderUpdate = (data) => {
  const fields = Object.keys(data);
  const errors = [];
  if (!fields.length) errors.push(`Mandá al menos uno de estos campos: ${EDITABLE_FIELDS.join(', ')}`);
  const notAllowed = fields.filter((f) => !EDITABLE_FIELDS.includes(f));
  if (notAllowed.length) {
    errors.push(`No se pueden editar: ${notAllowed.join(', ')}. Para el estado usá PATCH /api/orders/{oid}/status`);
  }
  if ('shippingAddress' in data && !isValidAddress(data.shippingAddress)) {
    errors.push('shippingAddress necesita street, city y postalCode');
  }
  if ('priority' in data && !PRIORITIES.includes(data.priority)) errors.push(`priority tiene que ser: ${PRIORITIES.join(', ')}`);
  if (errors.length) throw new ValidationError('Datos de edición inválidos', errors);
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
      history: [{ status: ORDER_STATUS.PENDING, at: new Date() }],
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

  async update(id, data = {}) {
    const order = await this.getById(id);
    validateOrderUpdate(data);
    if (!ORDER_EDITABLE_STATUSES.includes(order.status)) {
      throw new InvalidStateError(`Un envío "${order.status}" ya no se puede editar`, {
        currentStatus: order.status,
        editableStatuses: ORDER_EDITABLE_STATUSES,
      });
    }
    const changes = {};
    if (data.priority !== undefined) changes.priority = data.priority;
    if (data.shippingAddress !== undefined) {
      const { street, city, province, postalCode } = data.shippingAddress;
      changes.shippingAddress = { street, city, postalCode, ...(province !== undefined && { province }) };
    }
    const updated = await orderRepository.update(id, order.status, changes);
    if (!updated) throw new InvalidStateError('El envío cambió de estado mientras se editaba, volvé a intentar');
    logger.info(`Pedido ${order.code} editado: ${Object.keys(changes).join(', ')}`);
    return updated;
  },

  async remove(id) {
    const order = await this.getById(id);
    if (!ORDER_DELETABLE_STATUSES.includes(order.status)) {
      throw new InvalidStateError(`Un envío "${order.status}" no se puede borrar; solo pendientes o cancelados`, {
        currentStatus: order.status,
        deletableStatuses: ORDER_DELETABLE_STATUSES,
      });
    }
    const deleted = await orderRepository.delete(id, order.status);
    if (!deleted) throw new InvalidStateError('El envío cambió de estado mientras se borraba, volvé a intentar');

    // si no habia salido, el stock vuelve a estar disponible
    if (order.status === ORDER_STATUS.PENDING) {
      for (const item of order.items) {
        if (!item.product) continue;
        const product = await productRepository.incrementStock(item.product, item.quantity);
        if (product?.status === PRODUCT_STATUS.OUT_OF_STOCK && product.stock > 0) {
          await productRepository.update(product._id, { status: PRODUCT_STATUS.AVAILABLE });
        }
      }
    }
    await deliveryRepository.deleteByOrder(id);
    logger.info(`Pedido ${order.code} borrado (estaba ${order.status})`);
    return { _id: order._id, code: order.code };
  },

  // seguimiento publico por codigo: solo lo necesario para saber donde esta el envio, sin datos del cliente
  async tracking(rawCode) {
    const code = String(rawCode ?? '').trim().toUpperCase();
    if (!ORDER_CODE_PATTERN.test(code)) {
      throw new ValidationError('Código de seguimiento inválido, tiene que ser como PED-3F9A1C2B', { code: rawCode });
    }
    const order = await orderRepository.getByCode(code);
    if (!order) throw new TrackingCodeNotFoundError(code);
    const delivery = await deliveryRepository.getByOrderWithCourier(order._id);
    return {
      code: order.code,
      status: order.status,
      priority: order.priority,
      destinationCity: order.shippingAddress?.city ?? null,
      history: order.history ?? [],
      delivery: delivery
        ? {
            status: delivery.status,
            courier: delivery.courier?.first_name ?? null,
            scheduledDate: delivery.scheduledDate ?? null,
            deliveredAt: delivery.deliveredAt ?? null,
          }
        : null,
      createdAt: order.createdAt,
      updatedAt: order.updatedAt,
    };
  },
};
