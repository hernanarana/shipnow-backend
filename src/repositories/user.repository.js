import { UserModel } from '../models/user.model.js';
import { BaseRepository } from './base.repository.js';

class UserRepository extends BaseRepository {
  constructor() {
    super(UserModel);
  }

  findByEmail(email, { withPassword = false } = {}) {
    const query = this.model.findOne({ email: String(email).toLowerCase().trim() });
    if (withPassword) query.select('+password');
    return query.lean();
  }

  findIds(filter = {}, limit = 1000) {
    return this.model.find(filter).select('_id').limit(limit).lean();
  }
}

export const userRepository = new UserRepository();
