import { UserModel } from '../models/user.model.js';

// la password nunca sale del repository salvo que se pida explicitamente
class UserRepository {
  async getAll({ filter = {}, page = 1, limit = 10 } = {}) {
    const query = { active: true, ...filter };
    const [docs, total] = await Promise.all([
      UserModel.find(query)
        .select('-documents')
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      UserModel.countDocuments(query),
    ]);
    return { docs, total, page, limit, totalPages: Math.max(Math.ceil(total / limit), 1) };
  }

  getById(id) {
    return UserModel.findOne({ _id: id, active: true }).lean();
  }

  getByEmail(email, { withPassword = false } = {}) {
    const query = UserModel.findOne({ email: String(email).toLowerCase().trim() });
    if (withPassword) query.select('+password');
    return query.lean();
  }

  async create(data) {
    const user = await UserModel.create(data);
    const { password, ...rest } = user.toObject();
    return rest;
  }

  update(id, data) {
    return UserModel.findOneAndUpdate({ _id: id, active: true }, { $set: data }, { returnDocument: 'after', runValidators: true }).lean();
  }

  // agrega los metadatos del archivo al usuario y devuelve el usuario actualizado
  addDocument(id, metadata) {
    return UserModel.findOneAndUpdate({ _id: id, active: true }, { $push: { documents: metadata } }, { returnDocument: 'after' }).lean();
  }

  async insertMany(users) {
    const docs = await UserModel.insertMany(users);
    return docs.length;
  }

  // solo los ids, para armar relaciones en los mocks
  getIdsByRole(role, limit = 500) {
    return UserModel.find({ role, active: true }).select('_id').limit(limit).lean();
  }

  // baja logica
  deactivate(id) {
    return this.update(id, { active: false });
  }
}

export const userRepository = new UserRepository();
