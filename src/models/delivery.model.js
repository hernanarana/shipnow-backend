import mongoose, { Schema } from 'mongoose';
import { DELIVERY_STATUS } from '../constants/index.js';
import { fileSchema } from './schemas/file.schema.js';

const deliverySchema = new Schema(
  {
    order: { type: Schema.Types.ObjectId, ref: 'Order', required: true, unique: true },
    // puede no tener repartidor todavia (cuando esta pending)
    courier: { type: Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    status: { type: String, enum: Object.values(DELIVERY_STATUS), default: DELIVERY_STATUS.PENDING },
    scheduledDate: { type: Date },
    deliveredAt: { type: Date },
    notes: { type: String, trim: true },
    receipts: { type: [fileSchema], default: [] },
  },
  { timestamps: true, versionKey: false },
);

export const DeliveryModel = mongoose.model('Delivery', deliverySchema);
