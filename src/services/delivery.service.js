import { DELIVERY_STATUS, FILE_CATEGORIES, SHIPMENT_STATUS, USER_ROLES } from '../constants/index.js';
import { deliveryRepository } from '../repositories/delivery.repository.js';
import { shipmentRepository } from '../repositories/shipment.repository.js';
import { userRepository } from '../repositories/user.repository.js';
import { FileRequiredError, InvalidStateError, NotFoundError } from '../utils/errors.js';
import { removeStoredFiles, toFileMetadata } from '../utils/files.js';
import { logger } from '../utils/logger.js';
import { Validator, assertObjectId, isNonEmptyString, isObjectId, parsePagination } from '../utils/validators.js';
import { shipmentService } from './shipment.service.js';

const DELIVERY_STATUSES = Object.values(DELIVERY_STATUS);
const LIST_FIELDS = '-proofs';

const assertScheduled = (delivery) => {
  if (delivery.status !== DELIVERY_STATUS.SCHEDULED) {
    throw new InvalidStateError(`La entrega ya está en estado "${delivery.status}"`, { currentStatus: delivery.status });
  }
};

export const deliveryService = {
  async list(query = {}) {
    const { page, limit } = parsePagination(query);
    const filter = {};
    const v = new Validator();
    if (query.status !== undefined) {
      v.check(DELIVERY_STATUSES.includes(query.status), 'status', `status debe ser uno de: ${DELIVERY_STATUSES.join(', ')}`);
      filter.status = query.status;
    }
    if (query.courier !== undefined) {
      v.check(isObjectId(query.courier), 'courier', 'courier debe ser un ObjectId válido');
      filter.courier = query.courier;
    }
    v.throwIfInvalid('Filtros inválidos');
    return deliveryRepository.paginate(filter, { page, limit, select: LIST_FIELDS });
  },

  async getById(id) {
    assertObjectId(id, 'did');
    const delivery = await deliveryRepository.findById(id, {
      populate: [
        { path: 'shipment', select: 'trackingNumber status recipient' },
        { path: 'courier', select: 'first_name last_name email' },
      ],
    });
    if (!delivery) throw new NotFoundError('Entrega', id);
    return delivery;
  },

  async create({ shipmentId, courierId, scheduledDate, notes } = {}) {
    const date = scheduledDate ? new Date(scheduledDate) : null;
    new Validator()
      .check(isObjectId(shipmentId), 'shipmentId', 'shipmentId debe ser un ObjectId válido')
      .check(isObjectId(courierId), 'courierId', 'courierId debe ser un ObjectId válido')
      .check(date && !Number.isNaN(date.getTime()), 'scheduledDate', 'scheduledDate debe ser una fecha válida (ISO 8601)')
      .throwIfInvalid('Datos de entrega inválidos');

    const [shipment, courier] = await Promise.all([
      shipmentRepository.findById(shipmentId),
      userRepository.findById(courierId),
    ]);
    if (!shipment) throw new NotFoundError('Envío', shipmentId);
    if (!courier) throw new NotFoundError('Repartidor', courierId);
    new Validator()
      .check(courier.role === USER_ROLES.COURIER, 'courierId', `El usuario debe tener rol "${USER_ROLES.COURIER}"`)
      .throwIfInvalid('Repartidor inválido');

    if (shipment.status !== SHIPMENT_STATUS.IN_TRANSIT) {
      throw new InvalidStateError(
        `Solo se pueden programar entregas de envíos en estado "${SHIPMENT_STATUS.IN_TRANSIT}"`,
        { currentStatus: shipment.status },
      );
    }
    if (await deliveryRepository.findActiveByShipment(shipmentId)) {
      throw new InvalidStateError('El envío ya tiene una entrega programada');
    }

    const delivery = await deliveryRepository.create({
      shipment: shipmentId,
      courier: courierId,
      scheduledDate: date,
      notes,
    });
    await shipmentService.changeStatus(shipmentId, {
      status: SHIPMENT_STATUS.OUT_FOR_DELIVERY,
      note: `Entrega programada (${delivery._id})`,
    });
    logger.info(`Entrega creada: ${delivery._id} para envío ${shipmentId}`);
    return delivery;
  },

  async complete(id, { receivedBy, notes } = {}) {
    const delivery = await this.getById(id);
    assertScheduled(delivery);
    new Validator()
      .check(isNonEmptyString(receivedBy), 'receivedBy', 'receivedBy es obligatorio')
      .throwIfInvalid('Datos inválidos');

    const completedAt = new Date();
    const updated = await deliveryRepository.updateIfScheduled(id, {
      $set: { status: DELIVERY_STATUS.COMPLETED, receivedBy, completedAt, ...(notes && { notes }) },
    });
    if (!updated) throw new InvalidStateError('La entrega cambió de estado mientras se actualizaba');
    await shipmentService.changeStatus(String(delivery.shipment._id), {
      status: SHIPMENT_STATUS.DELIVERED,
      note: `Recibido por ${receivedBy}`,
    });
    logger.info(`Entrega completada: ${id}`);
    return updated;
  },

  async fail(id, { reason } = {}) {
    const delivery = await this.getById(id);
    assertScheduled(delivery);
    new Validator().check(isNonEmptyString(reason), 'reason', 'reason es obligatorio').throwIfInvalid('Datos inválidos');

    const updated = await deliveryRepository.updateIfScheduled(id, {
      $set: { status: DELIVERY_STATUS.FAILED, notes: reason },
    });
    if (!updated) throw new InvalidStateError('La entrega cambió de estado mientras se actualizaba');
    await shipmentService.changeStatus(String(delivery.shipment._id), {
      status: SHIPMENT_STATUS.IN_TRANSIT,
      note: `Entrega fallida: ${reason}`,
    });
    logger.warning(`Entrega fallida: ${id} (${reason})`);
    return updated;
  },

  async addProof(id, file) {
    try {
      assertObjectId(id, 'did');
      if (!file) throw new FileRequiredError('proof');
      const metadata = toFileMetadata(file, FILE_CATEGORIES.PROOF);
      const updated = await deliveryRepository.pushFiles(id, 'proofs', metadata);
      if (!updated) throw new NotFoundError('Entrega', id);
      logger.info(`Entrega ${id}: comprobante cargado (${file.originalname})`);
      return updated.proofs.at(-1);
    } catch (err) {
      await removeStoredFiles(file);
      throw err;
    }
  },
};
