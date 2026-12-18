import { ShipmentModel } from '../models/shipment.model.js';
import { BaseRepository } from './base.repository.js';

class ShipmentRepository extends BaseRepository {
  constructor() {
    super(ShipmentModel);
  }

  findByTrackingNumber(trackingNumber, { select } = {}) {
    return this.findOne({ trackingNumber: String(trackingNumber).toUpperCase() }, { select });
  }

  // solo cambia si sigue en el estado que espero
  updateStatus(id, fromStatus, toStatus, historyEntry, extra = {}) {
    return this.updateById(
      id,
      { $set: { status: toStatus, ...extra }, $push: { statusHistory: historyEntry } },
      { filter: { status: fromStatus } },
    );
  }
}

export const shipmentRepository = new ShipmentRepository();
