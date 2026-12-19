import bcrypt from 'bcryptjs';
import { config } from '../config/env.config.js';
import { logger } from '../config/logger.js';
import { MOCKS, MOCK_TYPES, USER_ROLES } from '../constants/index.js';
import { generateDelivery, generateOrder, generateUser } from '../mocks/generators.js';
import { deliveryRepository } from '../repositories/delivery.repository.js';
import { orderRepository } from '../repositories/order.repository.js';
import { userRepository } from '../repositories/user.repository.js';
import {
  InvalidMockQuantityError,
  InvalidMockTypeError,
  MockDependencyError,
  MockInsertError,
  ValidationError,
} from '../errors/index.js';

const ROLES = Object.values(USER_ROLES);
const TYPES = [...Object.values(MOCK_TYPES), 'all'];

const parseQty = (value) => {
  if (value === undefined || value === '') return MOCKS.DEFAULT_QTY;
  const details = { value, min: 1, max: MOCKS.MAX_QTY };
  const qty = Number(value);
  if (Number.isNaN(qty)) throw new InvalidMockQuantityError(`qty tiene que ser un número y llegó "${value}"`, details);
  if (qty < 0) throw new InvalidMockQuantityError('qty no puede ser negativo', details);
  if (!Number.isInteger(qty)) throw new InvalidMockQuantityError('qty tiene que ser un número entero', details);
  if (qty === 0) throw new InvalidMockQuantityError('qty tiene que ser al menos 1', details);
  if (qty > MOCKS.MAX_QTY) throw new InvalidMockQuantityError(`qty no puede ser mayor a ${MOCKS.MAX_QTY}`, details);
  return qty;
};

// si mongo falla al guardar, devuelvo un error controlado en vez de un 500 generico
const safeInsert = async (collection, fn) => {
  try {
    return await fn();
  } catch (err) {
    throw new MockInsertError(collection, err.message);
  }
};

const pickIds = (docs) => docs.map((d) => d._id);

// clientes mayormente, algun admin; los repartidores van aparte
const randomCustomerRole = (i) => (i % 10 === 9 ? USER_ROLES.ADMIN : USER_ROLES.USER);

// arma un set completo y relacionado: clientes, repartidores, pedidos y sus entregas
const buildDataset = (qty, password) => {
  const customers = Array.from({ length: qty }, (_, i) => generateUser({ role: randomCustomerRole(i), password }));
  const couriers = Array.from({ length: Math.max(Math.ceil(qty / 3), 1) }, () =>
    generateUser({ role: USER_ROLES.COURIER, password }),
  );
  const customerIds = pickIds(customers.filter((u) => u.role === USER_ROLES.USER));
  const courierIds = pickIds(couriers);
  const orders = Array.from({ length: qty }, (_, i) => generateOrder(customerIds[i % customerIds.length]));
  const deliveries = orders.map((o) => generateDelivery(o, courierIds));
  return { customers, couriers, orders, deliveries };
};

export const mocksService = {
  mockUsers({ qty, role } = {}) {
    if (role !== undefined && !ROLES.includes(role)) {
      throw new ValidationError(`role tiene que ser: ${ROLES.join(', ')}`, { field: 'role', value: role });
    }
    const n = parseQty(qty);
    logger.debug(`Mocks: generando ${n} usuarios (sin guardar)`);
    return Array.from({ length: n }, (_, i) => generateUser({ role: role ?? randomCustomerRole(i) }));
  },

  mockCouriers({ qty } = {}) {
    const n = parseQty(qty);
    logger.debug(`Mocks: generando ${n} repartidores (sin guardar)`);
    return Array.from({ length: n }, () => generateUser({ role: USER_ROLES.COURIER }));
  },

  mockOrders({ qty } = {}) {
    const n = parseQty(qty);
    logger.debug(`Mocks: generando ${n} pedidos (sin guardar)`);
    return buildDataset(n).orders;
  },

  // pedidos con su entrega y el repartidor asignado, para ver las relaciones
  mockDataset({ qty } = {}) {
    const n = parseQty(qty);
    logger.debug(`Mocks: generando dataset de ${n} (sin guardar)`);
    return buildDataset(n);
  },

  async seed({ type = MOCK_TYPES.USERS, qty } = {}) {
    if (!TYPES.includes(type)) throw new InvalidMockTypeError(type, TYPES);
    const n = parseQty(qty);
    logger.info(`Mocks: cargando ${n} registros de tipo "${type}" en MongoDB`);
    const password = await bcrypt.hash(MOCKS.PASSWORD, config.bcryptRounds);

    if (type === MOCK_TYPES.USERS) {
      const users = Array.from({ length: n }, (_, i) => generateUser({ role: randomCustomerRole(i), password }));
      const insertados = await safeInsert('users', () => userRepository.insertMany(users));
      logger.info(`Mocks: ${insertados} usuarios insertados`);
      return { insertados, coleccion: 'users' };
    }

    if (type === MOCK_TYPES.COURIERS) {
      const couriers = Array.from({ length: n }, () => generateUser({ role: USER_ROLES.COURIER, password }));
      const insertados = await safeInsert('couriers', () => userRepository.insertMany(couriers));
      logger.info(`Mocks: ${insertados} repartidores insertados`);
      return { insertados, coleccion: 'users (couriers)' };
    }

    if (type === MOCK_TYPES.ORDERS) {
      // usa los clientes y repartidores que ya estan en la base
      const [customers, couriers] = await Promise.all([
        userRepository.getIdsByRole(USER_ROLES.USER),
        userRepository.getIdsByRole(USER_ROLES.COURIER),
      ]);
      if (!customers.length || !couriers.length) {
        throw new MockDependencyError('Para generar pedidos primero cargá usuarios (type=users) y repartidores (type=couriers)');
      }
      const customerIds = pickIds(customers);
      const orders = Array.from({ length: n }, (_, i) => generateOrder(customerIds[i % customerIds.length]));
      const deliveries = orders.map((o) => generateDelivery(o, pickIds(couriers)));
      const insertados = await safeInsert('orders', () => orderRepository.insertMany(orders));
      const entregas = await safeInsert('deliveries', () => deliveryRepository.insertMany(deliveries));
      logger.info(`Mocks: ${insertados} pedidos y ${entregas} entregas insertados`);
      return { insertados, coleccion: 'orders', entregas };
    }

    // all: un set completo de una
    const { customers, couriers, orders, deliveries } = buildDataset(n, password);
    const users = await safeInsert('users', () => userRepository.insertMany([...customers, ...couriers]));
    const insertedOrders = await safeInsert('orders', () => orderRepository.insertMany(orders));
    const insertedDeliveries = await safeInsert('deliveries', () => deliveryRepository.insertMany(deliveries));
    logger.info(`Mocks: dataset completo insertado (${users} usuarios, ${insertedOrders} pedidos, ${insertedDeliveries} entregas)`);
    return {
      insertados: { users, orders: insertedOrders, deliveries: insertedDeliveries },
      coleccion: 'all',
      password: MOCKS.PASSWORD,
    };
  },
};
