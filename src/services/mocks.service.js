import bcrypt from 'bcryptjs';
import { faker } from '@faker-js/faker';
import { env } from '../config/env.js';
import { MOCKS } from '../constants/index.js';
import { generateShipment, generateUser } from '../mocks/generators.js';
import { shipmentRepository } from '../repositories/shipment.repository.js';
import { userRepository } from '../repositories/user.repository.js';
import { InvalidMockQuantityError, ValidationError } from '../utils/errors.js';
import { logger } from '../utils/logger.js';

const parseQty = (value, fallback, { min = 1 } = {}) => {
  if (value === undefined || value === '') return fallback;
  const qty = Number(value);
  if (!Number.isInteger(qty) || qty < min || qty > env.MOCKS_MAX_QTY) {
    throw new InvalidMockQuantityError(value, env.MOCKS_MAX_QTY);
  }
  return qty;
};

const hashedDefaultPassword = () => bcrypt.hash(MOCKS.DEFAULT_PASSWORD, env.BCRYPT_SALT_ROUNDS);

const withoutPassword = ({ password, ...user }) => user;

export const mocksService = {
  // no se guardan en la base
  async mockUsers(qtyParam) {
    const qty = parseQty(qtyParam, MOCKS.DEFAULT_USERS_QTY);
    const hash = await hashedDefaultPassword();
    return Array.from({ length: qty }, () => withoutPassword(generateUser(hash)));
  },

  async mockShipments(qtyParam) {
    const qty = parseQty(qtyParam, MOCKS.DEFAULT_SHIPMENTS_QTY);
    return Array.from({ length: qty }, () => generateShipment());
  },

  // estos si se insertan
  async generateData({ users, shipments } = {}) {
    const usersQty = parseQty(users, 0, { min: 0 });
    const shipmentsQty = parseQty(shipments, 0, { min: 0 });
    if (usersQty + shipmentsQty === 0) {
      throw new InvalidMockQuantityError(`users=${users ?? 0}, shipments=${shipments ?? 0}`, env.MOCKS_MAX_QTY);
    }

    let insertedUsers = [];
    if (usersQty > 0) {
      const hash = await hashedDefaultPassword();
      insertedUsers = await userRepository.insertMany(Array.from({ length: usersQty }, () => generateUser(hash)));
    }

    let insertedShipments = [];
    if (shipmentsQty > 0) {
      const senders = insertedUsers.length ? insertedUsers : await userRepository.findIds({}, 1000);
      if (!senders.length) {
        throw new ValidationError('No hay usuarios para asignar como remitentes. Generá usuarios primero.');
      }
      insertedShipments = await shipmentRepository.insertMany(
        Array.from({ length: shipmentsQty }, () => generateShipment(faker.helpers.arrayElement(senders)._id)),
      );
    }

    logger.info(`Mocks insertados: ${insertedUsers.length} usuarios, ${insertedShipments.length} envíos`);
    return {
      users: insertedUsers.length,
      shipments: insertedShipments.length,
      defaultPassword: usersQty > 0 ? MOCKS.DEFAULT_PASSWORD : undefined,
    };
  },
};
