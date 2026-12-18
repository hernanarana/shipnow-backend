import bcrypt from 'bcryptjs';
import { env } from '../config/env.js';
import { ACTIVE_SHIPMENT_STATUSES, FILE_CATEGORIES, USER_ROLES } from '../constants/index.js';
import { shipmentRepository } from '../repositories/shipment.repository.js';
import { userRepository } from '../repositories/user.repository.js';
import { ConflictError, FileRequiredError, InvalidStateError, NotFoundError } from '../utils/errors.js';
import { removeStoredFiles, toFileMetadata } from '../utils/files.js';
import { logger } from '../utils/logger.js';
import { EMAIL_REGEX, Validator, assertObjectId, isNonEmptyString, parsePagination } from '../utils/validators.js';

const ROLES = Object.values(USER_ROLES);
const LIST_FIELDS = '-documents';
const UPDATABLE_FIELDS = ['first_name', 'last_name', 'email', 'phone', 'role', 'password'];

const validateUserData = (data, { partial = false } = {}) => {
  const v = new Validator();
  const has = (field) => data[field] !== undefined;

  if (!partial || has('first_name')) v.check(isNonEmptyString(data.first_name), 'first_name', 'first_name es obligatorio');
  if (!partial || has('last_name')) v.check(isNonEmptyString(data.last_name), 'last_name', 'last_name es obligatorio');
  if (!partial || has('email')) {
    v.check(typeof data.email === 'string' && EMAIL_REGEX.test(data.email), 'email', 'email inválido');
  }
  if (!partial || has('password')) {
    v.check(typeof data.password === 'string' && data.password.length >= 8, 'password', 'password debe tener al menos 8 caracteres');
  }
  if (has('role')) v.check(ROLES.includes(data.role), 'role', `role debe ser uno de: ${ROLES.join(', ')}`);
  if (has('phone')) v.check(typeof data.phone === 'string', 'phone', 'phone debe ser texto');
  v.throwIfInvalid('Datos de usuario inválidos');
};

export const userService = {
  async list(query = {}) {
    const { page, limit } = parsePagination(query);
    const filter = {};
    if (query.role !== undefined) {
      new Validator().check(ROLES.includes(query.role), 'role', `role debe ser uno de: ${ROLES.join(', ')}`).throwIfInvalid();
      filter.role = query.role;
    }
    return userRepository.paginate(filter, { page, limit, select: LIST_FIELDS });
  },

  async getById(id) {
    assertObjectId(id, 'uid');
    const user = await userRepository.findById(id);
    if (!user) throw new NotFoundError('Usuario', id);
    return user;
  },

  async create(data = {}) {
    validateUserData(data);
    if (await userRepository.findByEmail(data.email)) {
      throw new ConflictError(`Ya existe un usuario con el email ${data.email}`);
    }
    const user = await userRepository.create({
      first_name: data.first_name,
      last_name: data.last_name,
      email: data.email,
      phone: data.phone,
      role: data.role ?? USER_ROLES.USER,
      password: await bcrypt.hash(data.password, env.BCRYPT_SALT_ROUNDS),
    });
    logger.info(`Usuario creado: ${user._id} (${user.email})`);
    return user;
  },

  async update(id, data = {}) {
    assertObjectId(id, 'uid');
    const changes = Object.fromEntries(Object.entries(data).filter(([key]) => UPDATABLE_FIELDS.includes(key)));
    new Validator()
      .check(Object.keys(changes).length > 0, 'body', `Debe enviar al menos uno de: ${UPDATABLE_FIELDS.join(', ')}`)
      .throwIfInvalid();
    validateUserData(changes, { partial: true });

    if (changes.email) {
      const existing = await userRepository.findByEmail(changes.email);
      if (existing && String(existing._id) !== id) {
        throw new ConflictError(`Ya existe un usuario con el email ${changes.email}`);
      }
    }
    if (changes.password) changes.password = await bcrypt.hash(changes.password, env.BCRYPT_SALT_ROUNDS);

    const updated = await userRepository.updateById(id, { $set: changes });
    if (!updated) throw new NotFoundError('Usuario', id);
    delete updated.password;
    logger.info(`Usuario actualizado: ${id}`);
    return updated;
  },

  async remove(id) {
    const user = await this.getById(id);
    const activeShipments = await shipmentRepository.count({ sender: id, status: { $in: ACTIVE_SHIPMENT_STATUSES } });
    if (activeShipments > 0) {
      throw new InvalidStateError(`El usuario tiene ${activeShipments} envío(s) activo(s) y no puede eliminarse`);
    }
    await userRepository.deleteById(id);
    await removeStoredFiles(user.documents);
    logger.info(`Usuario eliminado: ${id}`);
    return { _id: user._id, email: user.email };
  },

  async addDocuments(id, files = []) {
    try {
      assertObjectId(id, 'uid');
      if (!files.length) throw new FileRequiredError('documents');
      const metadata = toFileMetadata(files, FILE_CATEGORIES.DOCUMENT);
      const updated = await userRepository.pushFiles(id, 'documents', metadata);
      if (!updated) throw new NotFoundError('Usuario', id);
      logger.info(`Usuario ${id}: ${metadata.length} documento(s) cargado(s)`);
      return updated.documents;
    } catch (err) {
      await removeStoredFiles(files);
      throw err;
    }
  },
};
