// repo base, los services no tocan los modelos directo
export class BaseRepository {
  constructor(model) {
    this.model = model;
  }

  async create(data) {
    const doc = await this.model.create(data);
    return doc.toJSON();
  }

  async insertMany(docs) {
    const inserted = await this.model.insertMany(docs, { ordered: true });
    return inserted.map((doc) => doc.toJSON());
  }

  findById(id, { select, populate } = {}) {
    let query = this.model.findById(id);
    if (select) query = query.select(select);
    if (populate) query = query.populate(populate);
    return query.lean();
  }

  findOne(filter, { select } = {}) {
    let query = this.model.findOne(filter);
    if (select) query = query.select(select);
    return query.lean();
  }

  exists(filter) {
    return this.model.exists(filter);
  }

  count(filter = {}) {
    return this.model.countDocuments(filter);
  }

  async paginate(filter = {}, { page = 1, limit = 10, sort = { createdAt: -1 }, select, populate } = {}) {
    let query = this.model
      .find(filter)
      .sort(sort)
      .skip((page - 1) * limit)
      .limit(limit);
    if (select) query = query.select(select);
    if (populate) query = query.populate(populate);

    const [docs, totalDocs] = await Promise.all([query.lean(), this.model.countDocuments(filter)]);
    const totalPages = Math.max(Math.ceil(totalDocs / limit), 1);
    return {
      docs,
      page,
      limit,
      totalDocs,
      totalPages,
      hasPrevPage: page > 1,
      hasNextPage: page < totalPages,
    };
  }

  updateById(id, update, { filter = {} } = {}) {
    return this.model
      .findOneAndUpdate({ _id: id, ...filter }, update, { returnDocument: 'after', runValidators: true })
      .lean();
  }

  deleteById(id) {
    return this.model.findByIdAndDelete(id).lean();
  }

  pushFiles(id, field, files) {
    return this.updateById(id, { $push: { [field]: { $each: files } } });
  }
}
