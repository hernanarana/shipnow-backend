import { fakerES as faker } from '@faker-js/faker';
import mongoose from 'mongoose';
import {
  DELIVERY_STATUS,
  DELIVERY_STATUS_BY_ORDER,
  ORDER_PRIORITY,
  ORDER_STATUS,
  PRODUCT_CATEGORIES,
  USER_ROLES,
} from '../constants/index.js';

// arman objetos con la misma forma que los modelos, usando solo las constantes

const newId = () => new mongoose.Types.ObjectId();

export const generateUser = ({ role = USER_ROLES.USER, password } = {}) => {
  const first_name = faker.person.firstName();
  const last_name = faker.person.lastName();
  const user = {
    _id: newId(),
    first_name,
    last_name,
    email: faker.internet
      .email({ firstName: first_name, lastName: `${last_name}${faker.string.numeric(4)}`, provider: 'test.com' })
      .toLowerCase(),
    role,
    active: true,
  };
  if (password) user.password = password;
  return user;
};

const generateAddress = () => ({
  street: `${faker.location.street()} ${faker.number.int({ min: 1, max: 9999 })}`,
  city: faker.location.city(),
  province: faker.location.state(),
  postalCode: faker.location.zipCode('####'),
});

const generateItems = () =>
  Array.from({ length: faker.number.int({ min: 1, max: 4 }) }, () => ({
    title: faker.commerce.productName(),
    quantity: faker.number.int({ min: 1, max: 5 }),
    unitPrice: Number(faker.commerce.price({ min: 500, max: 80000 })),
    category: faker.helpers.arrayElement(Object.values(PRODUCT_CATEGORIES)),
  })).map(({ category, ...item }) => item);

// recorrido de estados hasta llegar al actual (cancelado puede pasar antes por preparing o no)
const STATUS_PATH = {
  [ORDER_STATUS.PENDING]: [ORDER_STATUS.PENDING],
  [ORDER_STATUS.PREPARING]: [ORDER_STATUS.PENDING, ORDER_STATUS.PREPARING],
  [ORDER_STATUS.IN_TRANSIT]: [ORDER_STATUS.PENDING, ORDER_STATUS.PREPARING, ORDER_STATUS.IN_TRANSIT],
  [ORDER_STATUS.DELIVERED]: [ORDER_STATUS.PENDING, ORDER_STATUS.PREPARING, ORDER_STATUS.IN_TRANSIT, ORDER_STATUS.DELIVERED],
};

const generateHistory = (status, createdAt) => {
  const path =
    status === ORDER_STATUS.CANCELLED
      ? [ORDER_STATUS.PENDING, ...(faker.datatype.boolean() ? [ORDER_STATUS.PREPARING] : []), ORDER_STATUS.CANCELLED]
      : STATUS_PATH[status];
  let at = createdAt;
  return path.map((s, i) => {
    if (i > 0) at = new Date(at.getTime() + faker.number.int({ min: 1, max: 30 }) * 60 * 60 * 1000);
    return { status: s, at };
  });
};

export const generateOrder = (customerId) => {
  const items = generateItems();
  const total = items.reduce((acc, i) => acc + i.quantity * i.unitPrice, 0);
  const status = faker.helpers.arrayElement(Object.values(ORDER_STATUS));
  const createdAt = faker.date.recent({ days: 20 });
  return {
    _id: newId(),
    code: `PED-${faker.string.alphanumeric({ length: 8, casing: 'upper' })}`,
    customer: customerId,
    items,
    total: Math.round(total * 100) / 100,
    status,
    priority: faker.helpers.weightedArrayElement([
      { weight: 2, value: ORDER_PRIORITY.LOW },
      { weight: 5, value: ORDER_PRIORITY.NORMAL },
      { weight: 2, value: ORDER_PRIORITY.HIGH },
      { weight: 1, value: ORDER_PRIORITY.URGENT },
    ]),
    shippingAddress: generateAddress(),
    history: generateHistory(status, createdAt),
    createdAt,
  };
};

// la entrega sigue el estado del pedido; si todavia esta pending no tiene repartidor
export const generateDelivery = (order, courierIds = []) => {
  const status = DELIVERY_STATUS_BY_ORDER[order.status];
  const needsCourier = status !== DELIVERY_STATUS.PENDING;
  const scheduledDate = faker.date.soon({ days: 5, refDate: order.createdAt });
  return {
    _id: newId(),
    order: order._id,
    courier: needsCourier ? faker.helpers.arrayElement(courierIds) : null,
    status,
    scheduledDate,
    ...(status === DELIVERY_STATUS.COMPLETED && { deliveredAt: scheduledDate }),
    ...(status === DELIVERY_STATUS.FAILED && { notes: 'Pedido cancelado' }),
  };
};
