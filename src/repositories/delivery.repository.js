import { DELIVERY_STATUS } from '../constants/index.js';
import { DeliveryModel } from '../models/delivery.model.js';
import { BaseRepository } from './base.repository.js';

class DeliveryRepository extends BaseRepository {
  constructor() {
    super(DeliveryModel);
  }

  findActiveByShipment(shipmentId) {
    return this.findOne({ shipment: shipmentId, status: DELIVERY_STATUS.SCHEDULED });
  }

  updateIfScheduled(id, update) {
    return this.updateById(id, update, { filter: { status: DELIVERY_STATUS.SCHEDULED } });
  }
}

export const deliveryRepository = new DeliveryRepository();
