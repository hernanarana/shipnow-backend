import { DeliveryModel } from '../models/delivery.model.js';

class DeliveryRepository {
  async getAll({ filter = {}, page = 1, limit = 10 } = {}) {
    const [docs, total] = await Promise.all([
      DeliveryModel.find(filter)
        .select('-receipts')
        .populate('order', 'code status priority')
        .populate('courier', 'first_name last_name email role')
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      DeliveryModel.countDocuments(filter),
    ]);
    return { docs, total, page, limit, totalPages: Math.max(Math.ceil(total / limit), 1) };
  }

  getById(id) {
    return DeliveryModel.findById(id)
      .populate('order', 'code status priority')
      .populate('courier', 'first_name last_name email role')
      .lean();
  }

  addReceipt(id, metadata) {
    return DeliveryModel.findByIdAndUpdate(id, { $push: { receipts: metadata } }, { returnDocument: 'after' })
      .populate('order', 'code status priority')
      .populate('courier', 'first_name last_name email role')
      .lean();
  }

  async create(data) {
    const delivery = await DeliveryModel.create(data);
    return delivery.toObject();
  }

  getByOrder(orderId) {
    return DeliveryModel.findOne({ order: orderId }).lean();
  }

  updateStatusByOrder(orderId, status, extra = {}) {
    return DeliveryModel.findOneAndUpdate({ order: orderId }, { $set: { status, ...extra } }, { returnDocument: 'after' }).lean();
  }

  getByOrderWithCourier(orderId) {
    return DeliveryModel.findOne({ order: orderId }).select('status courier scheduledDate deliveredAt').populate('courier', 'first_name').lean();
  }

  deleteByOrder(orderId) {
    return DeliveryModel.deleteOne({ order: orderId });
  }

  async insertMany(deliveries) {
    const docs = await DeliveryModel.insertMany(deliveries);
    return docs.length;
  }
}

export const deliveryRepository = new DeliveryRepository();
