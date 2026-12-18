import mongoose, { Schema } from 'mongoose';
import { DELIVERY_STATUS } from '../constants/index.js';
import { fileSchema } from './schemas/file.schema.js';

const deliverySchema = new Schema(
  {
    shipment: { type: Schema.Types.ObjectId, ref: 'Shipment', required: true },
    courier: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    status: {
      type: String,
      enum: Object.values(DELIVERY_STATUS),
      default: DELIVERY_STATUS.SCHEDULED,
      index: true,
    },
    scheduledDate: { type: Date, required: true },
    completedAt: { type: Date },
    receivedBy: { type: String, trim: true, maxlength: 120 },
    notes: { type: String, trim: true, maxlength: 500 },
    proofs: { type: [fileSchema], default: [] },
  },
  { timestamps: true, versionKey: false },
);

deliverySchema.index({ shipment: 1, createdAt: -1 });

// una sola entrega programada por envio
deliverySchema.index(
  { shipment: 1 },
  { unique: true, partialFilterExpression: { status: DELIVERY_STATUS.SCHEDULED }, name: 'one_active_delivery' },
);

export const DeliveryModel = mongoose.model('Delivery', deliverySchema);
