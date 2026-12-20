import { OrderModel } from '../models/order.model.js';

const LIST_FIELDS = 'code customer total status priority createdAt';

class OrderRepository {
  async getAll({ filter = {}, page = 1, limit = 10 } = {}) {
    const [docs, total] = await Promise.all([
      OrderModel.find(filter)
        .select(LIST_FIELDS)
        .populate('customer', 'first_name last_name email')
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      OrderModel.countDocuments(filter),
    ]);
    return { docs, total, page, limit, totalPages: Math.max(Math.ceil(total / limit), 1) };
  }

  getByCode(code) {
    return OrderModel.findOne({ code }).select('code status priority shippingAddress.city history createdAt updatedAt').lean();
  }

  getById(id) {
    return OrderModel.findById(id).populate('customer', 'first_name last_name email').lean();
  }

  // solo cambia si el pedido sigue en el estado que se leyo
  updateStatus(id, from, to) {
    return OrderModel.findOneAndUpdate(
      { _id: id, status: from },
      { $set: { status: to }, $push: { history: { status: to, at: new Date() } } },
      { returnDocument: 'after' },
    )
      .populate('customer', 'first_name last_name email')
      .lean();
  }

  // solo se edita mientras sigue en el estado que se leyo (si cambio en el medio, no toca nada)
  update(id, status, data) {
    return OrderModel.findOneAndUpdate({ _id: id, status }, { $set: data }, { returnDocument: 'after', runValidators: true })
      .populate('customer', 'first_name last_name email')
      .lean();
  }

  delete(id, status) {
    return OrderModel.findOneAndDelete({ _id: id, status }).lean();
  }

  async create(data) {
    const order = await OrderModel.create(data);
    return order.toObject();
  }

  async insertMany(orders) {
    const docs = await OrderModel.insertMany(orders);
    return docs.length;
  }
}

export const orderRepository = new OrderRepository();
