import bcrypt from 'bcryptjs';
import { config } from '../config/env.config.js';
import { logger } from '../config/logger.js';
import { DOCUMENT_TYPES, FILE_FIELD, UPLOAD_FOLDERS, UPLOAD_LIMITS, USER_ROLES } from '../constants/index.js';
import { userRepository } from '../repositories/user.repository.js';
import {
  DuplicateEmailError,
  FileRequiredError,
  InvalidStateError,
  InvalidDocumentTypeError,
  UserNotFoundError,
  ValidationError,
} from '../errors/index.js';
import { storeFile, withUploadCleanup } from '../utils/files.js';
import { EMAIL_REGEX, assertObjectId, isNonEmptyString, parsePagination } from '../utils/validators.js';

const ROLES = Object.values(USER_ROLES);
const EDITABLE = ['first_name', 'last_name', 'email', 'password', 'role'];

const validate = (data, { partial = false } = {}) => {
  const errors = [];
  const has = (k) => data[k] !== undefined;
  if (!partial || has('first_name')) if (!isNonEmptyString(data.first_name)) errors.push('first_name es obligatorio');
  if (!partial || has('last_name')) if (!isNonEmptyString(data.last_name)) errors.push('last_name es obligatorio');
  if (!partial || has('email')) if (typeof data.email !== 'string' || !EMAIL_REGEX.test(data.email)) errors.push('email inválido');
  if (!partial || has('password')) if (typeof data.password !== 'string' || data.password.length < 8) errors.push('password tiene que tener al menos 8 caracteres');
  if (has('role') && !ROLES.includes(data.role)) errors.push(`role tiene que ser: ${ROLES.join(', ')}`);
  if (errors.length) throw new ValidationError('Datos de usuario inválidos', errors);
};

export const userService = {
  async list(query = {}) {
    const { page, limit } = parsePagination(query);
    const filter = {};
    if (query.role) {
      if (!ROLES.includes(query.role)) throw new ValidationError(`role tiene que ser: ${ROLES.join(', ')}`);
      filter.role = query.role;
    }
    return userRepository.getAll({ filter, page, limit });
  },

  async getById(id) {
    assertObjectId(id, 'uid');
    const user = await userRepository.getById(id);
    if (!user) throw new UserNotFoundError(id);
    return user;
  },

  async create(data = {}) {
    validate(data);
    if (await userRepository.getByEmail(data.email)) throw new DuplicateEmailError(data.email);
    const user = await userRepository.create({
      first_name: data.first_name,
      last_name: data.last_name,
      email: data.email,
      role: data.role ?? USER_ROLES.USER,
      password: await bcrypt.hash(data.password, config.bcryptRounds),
    });
    logger.info(`Usuario creado: ${user.email} (${user.role})`);
    return user;
  },

  async update(id, data = {}) {
    await this.getById(id);
    const changes = Object.fromEntries(Object.entries(data).filter(([k]) => EDITABLE.includes(k)));
    if (!Object.keys(changes).length) throw new ValidationError(`Mandá al menos uno de: ${EDITABLE.join(', ')}`);
    validate(changes, { partial: true });
    if (changes.email) {
      const other = await userRepository.getByEmail(changes.email);
      if (other && String(other._id) !== id) throw new DuplicateEmailError(changes.email);
    }
    if (changes.password) changes.password = await bcrypt.hash(changes.password, config.bcryptRounds);
    return userRepository.update(id, changes);
  },

  async remove(id) {
    await this.getById(id);
    await userRepository.deactivate(id);
    logger.info(`Usuario dado de baja: ${id}`);
    return { _id: id, active: false };
  },

  // documento de usuario: valida todo antes de mover el archivo a su carpeta final
  async addDocument(id, file, { documentType } = {}) {
    return withUploadCleanup(file, async () => {
      assertObjectId(id, 'uid');
      if (!file) throw new FileRequiredError(FILE_FIELD);
      const types = Object.values(DOCUMENT_TYPES);
      if (!types.includes(documentType)) throw new InvalidDocumentTypeError(documentType, types);

      const user = await userRepository.getById(id);
      if (!user) throw new UserNotFoundError(id);
      if (documentType === DOCUMENT_TYPES.DRIVER_LICENSE && user.role !== USER_ROLES.COURIER) {
        throw new ValidationError(`Solo los repartidores pueden cargar "${DOCUMENT_TYPES.DRIVER_LICENSE}"`, { role: user.role });
      }

      if ((user.documents?.length ?? 0) >= UPLOAD_LIMITS.MAX_DOCUMENTS_PER_USER) {
        throw new InvalidStateError(`El usuario ya tiene el máximo de ${UPLOAD_LIMITS.MAX_DOCUMENTS_PER_USER} documentos`, {
          max: UPLOAD_LIMITS.MAX_DOCUMENTS_PER_USER,
        });
      }

      const metadata = await storeFile(file, UPLOAD_FOLDERS[documentType], documentType);
      const updated = await userRepository.addDocument(id, metadata);
      logger.info(`Documento ${documentType} cargado para ${user.email}: ${metadata.originalName} (${Math.round(metadata.size / 1024)} KB)`);
      return updated;
    });
  },

  async listDocuments(id) {
    const user = await this.getById(id);
    return user.documents ?? [];
  },
};
