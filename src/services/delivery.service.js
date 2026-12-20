import { logger } from '../config/logger.js';
import {
  DELIVERY_STATUS,
  FILE_FIELD,
  RECEIPT_ALLOWED_STATUSES,
  RECEIPT_TYPE,
  UPLOAD_FOLDERS,
  UPLOAD_LIMITS,
} from '../constants/index.js';
import { DeliveryNotFoundError, FileRequiredError, InvalidStateError, ValidationError } from '../errors/index.js';
import { deliveryRepository } from '../repositories/delivery.repository.js';
import { storeFile, withUploadCleanup } from '../utils/files.js';
import { assertObjectId, parsePagination } from '../utils/validators.js';

const DELIVERY_STATUSES = Object.values(DELIVERY_STATUS);

export const deliveryService = {
  async list(query = {}) {
    const { page, limit } = parsePagination(query);
    const filter = {};
    if (query.status !== undefined) {
      if (!DELIVERY_STATUSES.includes(query.status)) {
        throw new ValidationError(`status tiene que ser: ${DELIVERY_STATUSES.join(', ')}`, { field: 'status', value: query.status });
      }
      filter.status = query.status;
    }
    return deliveryRepository.getAll({ filter, page, limit });
  },

  async getById(id) {
    assertObjectId(id, 'did');
    const delivery = await deliveryRepository.getById(id);
    if (!delivery) throw new DeliveryNotFoundError(id);
    return delivery;
  },

  // comprobante de entrega: solo si la entrega ya salio o se completo
  async addReceipt(id, file) {
    return withUploadCleanup(file, async () => {
      assertObjectId(id, 'did');
      if (!file) throw new FileRequiredError(FILE_FIELD);

      const delivery = await this.getById(id);
      if (!RECEIPT_ALLOWED_STATUSES.includes(delivery.status)) {
        throw new InvalidStateError(`No se puede adjuntar un comprobante a una entrega "${delivery.status}"`, {
          currentStatus: delivery.status,
          allowed: RECEIPT_ALLOWED_STATUSES,
        });
      }

      if ((delivery.receipts?.length ?? 0) >= UPLOAD_LIMITS.MAX_RECEIPTS_PER_DELIVERY) {
        throw new InvalidStateError(`La entrega ya tiene el máximo de ${UPLOAD_LIMITS.MAX_RECEIPTS_PER_DELIVERY} comprobantes`, {
          max: UPLOAD_LIMITS.MAX_RECEIPTS_PER_DELIVERY,
        });
      }

      const metadata = await storeFile(file, UPLOAD_FOLDERS[RECEIPT_TYPE], RECEIPT_TYPE);
      const updated = await deliveryRepository.addReceipt(id, metadata);
      logger.info(`Comprobante ${metadata.originalName} asociado a la entrega ${id} (pedido ${delivery.order?.code})`);
      return updated;
    });
  },
};
