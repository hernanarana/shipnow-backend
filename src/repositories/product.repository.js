import { PRODUCT_STATUS } from '../constants/index.js';
import { ProductModel } from '../models/product.model.js';

// campos que se muestran en los listados
const LIST_FIELDS = 'title code price stock category status';

class ProductRepository {
  // por defecto no trae los discontinuados
  async getAll({ filter = {}, page = 1, limit = 10, includeDiscontinued = false } = {}) {
    const query = includeDiscontinued ? { ...filter } : { status: { $ne: PRODUCT_STATUS.DISCONTINUED }, ...filter };
    const [docs, total] = await Promise.all([
      ProductModel.find(query)
        .select(LIST_FIELDS)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      ProductModel.countDocuments(query),
    ]);
    return { docs, total, page, limit, totalPages: Math.max(Math.ceil(total / limit), 1) };
  }

  getById(id) {
    return ProductModel.findById(id).lean();
  }

  existsByCode(code, excludeId) {
    const filter = { code: String(code).toUpperCase() };
    if (excludeId) filter._id = { $ne: excludeId };
    return ProductModel.exists(filter);
  }

  async create(data) {
    const product = await ProductModel.create(data);
    return product.toObject();
  }

  update(id, data) {
    return ProductModel.findByIdAndUpdate(id, { $set: data }, { returnDocument: 'after', runValidators: true }).lean();
  }

  // descuenta solo si alcanza el stock (evita quedar en negativo si llegan dos pedidos juntos)
  decrementStock(id, qty) {
    return ProductModel.findOneAndUpdate(
      { _id: id, stock: { $gte: qty } },
      { $inc: { stock: -qty } },
      { returnDocument: 'after' },
    ).lean();
  }

  // devuelve stock cuando se borra un envio que todavia no salio
  incrementStock(id, qty) {
    return ProductModel.findByIdAndUpdate(id, { $inc: { stock: qty } }, { returnDocument: 'after' }).lean();
  }

  delete(id) {
    return ProductModel.findByIdAndDelete(id).lean();
  }
}

export const productRepository = new ProductRepository();
