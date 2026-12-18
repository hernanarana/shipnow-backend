import { fakerES as faker } from '@faker-js/faker';
import mongoose from 'mongoose';
import {
  AR_PROVINCES,
  PACKAGE_LIMITS,
  SERVICE_TYPES,
  SHIPMENT_STATUS,
  SHIPMENT_STATUS_PATHS,
  USER_ROLES,
} from '../constants/index.js';
import { calculateCost, estimateDeliveryDate, generateTrackingNumber } from '../utils/shipping.js';

const pick = (obj) => faker.helpers.arrayElement(Object.values(obj));

export const generateAddress = () => ({
  street: `${faker.location.street()} ${faker.number.int({ min: 1, max: 9999 })}`,
  city: faker.location.city(),
  province: faker.helpers.arrayElement(AR_PROVINCES),
  postalCode: faker.location.zipCode('####'),
  country: 'Argentina',
});

// la password viene hasheada (hashear 500 veces tarda mucho)
export const generateUser = (hashedPassword) => {
  const first_name = faker.person.firstName();
  const last_name = faker.person.lastName();
  return {
    _id: new mongoose.Types.ObjectId(),
    first_name,
    last_name,
    email: faker.internet
      .email({ firstName: first_name, lastName: `${last_name}.${faker.string.alphanumeric(5)}` })
      .toLowerCase(),
    password: hashedPassword,
    phone: faker.phone.number(),
    role: faker.helpers.weightedArrayElement([
      { weight: 7, value: USER_ROLES.USER },
      { weight: 2, value: USER_ROLES.COURIER },
      { weight: 1, value: USER_ROLES.ADMIN },
    ]),
    documents: [],
  };
};

export const generateShipment = (senderId = new mongoose.Types.ObjectId()) => {
  const serviceType = pick(SERVICE_TYPES);
  const status = pick(SHIPMENT_STATUS);
  const createdAt = faker.date.recent({ days: 30 });
  const weightKg = faker.number.float({ min: 0.1, max: PACKAGE_LIMITS.MAX_WEIGHT_KG / 2, fractionDigits: 2 });

  let cursor = createdAt.getTime();
  const statusHistory = SHIPMENT_STATUS_PATHS[status].map((step, index) => {
    if (index > 0) cursor += faker.number.int({ min: 1, max: 36 }) * 60 * 60 * 1000;
    return {
      status: step,
      note: index === 0 ? 'Envío creado' : `Cambio a ${step}`,
      location: faker.location.city(),
      changedAt: new Date(cursor),
    };
  });

  return {
    _id: new mongoose.Types.ObjectId(),
    trackingNumber: generateTrackingNumber(createdAt),
    sender: senderId,
    recipient: {
      name: faker.person.fullName(),
      phone: faker.phone.number(),
      email: faker.internet.email().toLowerCase(),
      address: generateAddress(),
    },
    origin: generateAddress(),
    package: {
      weightKg,
      lengthCm: faker.number.int({ min: 5, max: 120 }),
      widthCm: faker.number.int({ min: 5, max: 80 }),
      heightCm: faker.number.int({ min: 2, max: 80 }),
      description: faker.commerce.productName(),
      declaredValue: Number(faker.commerce.price({ min: 1000, max: 500000 })),
    },
    serviceType,
    status,
    statusHistory,
    cost: calculateCost(serviceType, weightKg),
    estimatedDeliveryDate: estimateDeliveryDate(serviceType, createdAt),
    ...(status === SHIPMENT_STATUS.DELIVERED && { deliveredAt: statusHistory.at(-1).changedAt }),
    receipts: [],
    createdAt,
    updatedAt: statusHistory.at(-1).changedAt,
  };
};
