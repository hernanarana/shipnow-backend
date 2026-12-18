import {
  DELETABLE_SHIPMENT_STATUSES,
  FILE_CATEGORIES,
  PACKAGE_LIMITS,
  SERVICE_TYPES,
  SHIPMENT_STATUS,
  SHIPMENT_TRANSITIONS,
} from '../constants/index.js';
import { shipmentRepository } from '../repositories/shipment.repository.js';
import { userRepository } from '../repositories/user.repository.js';
import { FileRequiredError, InvalidStateError, NotFoundError, ValidationError } from '../utils/errors.js';
import { removeStoredFiles, toFileMetadata } from '../utils/files.js';
import { logger } from '../utils/logger.js';
import { calculateCost, estimateDeliveryDate, generateTrackingNumber } from '../utils/shipping.js';
import { Validator, assertObjectId, isNonEmptyString, isObjectId, parsePagination } from '../utils/validators.js';

const STATUSES = Object.values(SHIPMENT_STATUS);
const SERVICES = Object.values(SERVICE_TYPES);
// en el listado no mando historial ni comprobantes (respuestas mas livianas)
const LIST_FIELDS = '-statusHistory -receipts';
const PUBLIC_TRACKING_FIELDS =
  'trackingNumber status statusHistory serviceType estimatedDeliveryDate deliveredAt origin.city origin.province recipient.address.city recipient.address.province createdAt';

const validateAddress = (v, address, field) => {
  const ok = address && typeof address === 'object';
  v.check(ok, field, `${field} es obligatorio`);
  if (!ok) return;
  v.check(isNonEmptyString(address.street), `${field}.street`, 'street es obligatorio');
  v.check(isNonEmptyString(address.city), `${field}.city`, 'city es obligatorio');
  v.check(isNonEmptyString(address.postalCode), `${field}.postalCode`, 'postalCode es obligatorio');
};

const validatePackage = (v, pkg) => {
  const ok = pkg && typeof pkg === 'object';
  v.check(ok, 'package', 'package es obligatorio');
  if (!ok) return;
  v.check(
    typeof pkg.weightKg === 'number' &&
      pkg.weightKg >= PACKAGE_LIMITS.MIN_WEIGHT_KG &&
      pkg.weightKg <= PACKAGE_LIMITS.MAX_WEIGHT_KG,
    'package.weightKg',
    `weightKg debe ser un número entre ${PACKAGE_LIMITS.MIN_WEIGHT_KG} y ${PACKAGE_LIMITS.MAX_WEIGHT_KG}`,
  );
  for (const dim of ['lengthCm', 'widthCm', 'heightCm']) {
    if (pkg[dim] !== undefined) {
      v.check(
        typeof pkg[dim] === 'number' && pkg[dim] >= 0 && pkg[dim] <= PACKAGE_LIMITS.MAX_DIMENSION_CM,
        `package.${dim}`,
        `${dim} debe ser un número entre 0 y ${PACKAGE_LIMITS.MAX_DIMENSION_CM}`,
      );
    }
  }
};

const validateShipmentData = (data, { partial = false } = {}) => {
  const v = new Validator();
  const has = (field) => data[field] !== undefined;

  if (!partial) v.check(isObjectId(data.sender), 'sender', 'sender debe ser un ObjectId válido');
  if (!partial || has('recipient')) {
    const r = data.recipient;
    v.check(r && typeof r === 'object', 'recipient', 'recipient es obligatorio');
    if (r && typeof r === 'object') {
      v.check(isNonEmptyString(r.name), 'recipient.name', 'recipient.name es obligatorio');
      validateAddress(v, r.address, 'recipient.address');
    }
  }
  if (!partial || has('origin')) validateAddress(v, data.origin, 'origin');
  if (!partial || has('package')) validatePackage(v, data.package);
  if (has('serviceType')) v.check(SERVICES.includes(data.serviceType), 'serviceType', `serviceType debe ser uno de: ${SERVICES.join(', ')}`);
  v.throwIfInvalid('Datos de envío inválidos');
};

const assertTransition = (from, to) => {
  if (!SHIPMENT_TRANSITIONS[from]?.includes(to)) {
    throw new InvalidStateError(`No se puede pasar un envío de "${from}" a "${to}"`, {
      currentStatus: from,
      allowed: SHIPMENT_TRANSITIONS[from] ?? [],
    });
  }
};

export const shipmentService = {
  async list(query = {}) {
    const { page, limit } = parsePagination(query);
    const filter = {};
    const v = new Validator();
    if (query.status !== undefined) {
      v.check(STATUSES.includes(query.status), 'status', `status debe ser uno de: ${STATUSES.join(', ')}`);
      filter.status = query.status;
    }
    if (query.sender !== undefined) {
      v.check(isObjectId(query.sender), 'sender', 'sender debe ser un ObjectId válido');
      filter.sender = query.sender;
    }
    v.throwIfInvalid('Filtros inválidos');
    return shipmentRepository.paginate(filter, { page, limit, select: LIST_FIELDS });
  },

  async getById(id) {
    assertObjectId(id, 'sid');
    const shipment = await shipmentRepository.findById(id, {
      populate: { path: 'sender', select: 'first_name last_name email' },
    });
    if (!shipment) throw new NotFoundError('Envío', id);
    return shipment;
  },

  async track(trackingNumber) {
    if (!isNonEmptyString(trackingNumber)) throw new ValidationError('trackingNumber es obligatorio');
    const shipment = await shipmentRepository.findByTrackingNumber(trackingNumber, { select: PUBLIC_TRACKING_FIELDS });
    if (!shipment) throw new NotFoundError(`Envío con tracking "${trackingNumber}"`);
    return shipment;
  },

  async create(data = {}) {
    validateShipmentData(data);
    if (!(await userRepository.exists({ _id: data.sender }))) throw new NotFoundError('Usuario remitente', data.sender);

    const serviceType = data.serviceType ?? SERVICE_TYPES.STANDARD;
    const now = new Date();
    const shipment = await shipmentRepository.create({
      trackingNumber: generateTrackingNumber(now),
      sender: data.sender,
      recipient: data.recipient,
      origin: data.origin,
      package: data.package,
      serviceType,
      status: SHIPMENT_STATUS.PENDING,
      statusHistory: [{ status: SHIPMENT_STATUS.PENDING, note: 'Envío creado', changedAt: now }],
      cost: calculateCost(serviceType, data.package.weightKg),
      estimatedDeliveryDate: estimateDeliveryDate(serviceType, now),
    });
    logger.info(`Envío creado: ${shipment._id} (${shipment.trackingNumber})`);
    return shipment;
  },

  async update(id, data = {}) {
    const current = await this.getById(id);
    if (current.status !== SHIPMENT_STATUS.PENDING) {
      throw new InvalidStateError(`Solo se pueden modificar envíos en estado "${SHIPMENT_STATUS.PENDING}"`, {
        currentStatus: current.status,
      });
    }
    const changes = Object.fromEntries(
      Object.entries(data).filter(([key]) => ['recipient', 'origin', 'package', 'serviceType'].includes(key)),
    );
    new Validator()
      .check(Object.keys(changes).length > 0, 'body', 'Debe enviar al menos uno de: recipient, origin, package, serviceType')
      .throwIfInvalid();
    validateShipmentData(changes, { partial: true });

    const serviceType = changes.serviceType ?? current.serviceType;
    const weightKg = changes.package?.weightKg ?? current.package.weightKg;
    changes.cost = calculateCost(serviceType, weightKg);
    changes.estimatedDeliveryDate = estimateDeliveryDate(serviceType, current.createdAt);

    const updated = await shipmentRepository.updateById(id, { $set: changes }, { filter: { status: SHIPMENT_STATUS.PENDING } });
    if (!updated) throw new InvalidStateError('El envío cambió de estado mientras se actualizaba');
    logger.info(`Envío actualizado: ${id}`);
    return updated;
  },

  async changeStatus(id, { status, note, location } = {}) {
    new Validator()
      .check(STATUSES.includes(status), 'status', `status debe ser uno de: ${STATUSES.join(', ')}`)
      .throwIfInvalid('Estado inválido');
    const current = await this.getById(id);
    assertTransition(current.status, status);

    const changedAt = new Date();
    const extra = status === SHIPMENT_STATUS.DELIVERED ? { deliveredAt: changedAt } : {};
    const updated = await shipmentRepository.updateStatus(
      id,
      current.status,
      status,
      { status, note, location, changedAt },
      extra,
    );
    if (!updated) throw new InvalidStateError('El envío cambió de estado mientras se actualizaba');
    logger.info(`Envío ${id}: ${current.status} -> ${status}`);
    return updated;
  },

  async remove(id) {
    const current = await this.getById(id);
    if (!DELETABLE_SHIPMENT_STATUSES.includes(current.status)) {
      throw new InvalidStateError(
        `Solo se pueden eliminar envíos en estado: ${DELETABLE_SHIPMENT_STATUSES.join(', ')}`,
        { currentStatus: current.status },
      );
    }
    await shipmentRepository.deleteById(id);
    await removeStoredFiles(current.receipts);
    logger.info(`Envío eliminado: ${id}`);
    return { _id: current._id, trackingNumber: current.trackingNumber };
  },

  async addReceipt(id, file) {
    try {
      assertObjectId(id, 'sid');
      if (!file) throw new FileRequiredError('receipt');
      const metadata = toFileMetadata(file, FILE_CATEGORIES.RECEIPT);
      const updated = await shipmentRepository.pushFiles(id, 'receipts', metadata);
      if (!updated) throw new NotFoundError('Envío', id);
      logger.info(`Envío ${id}: comprobante cargado (${file.originalname})`);
      return updated.receipts.at(-1);
    } catch (err) {
      await removeStoredFiles(file);
      throw err;
    }
  },
};
