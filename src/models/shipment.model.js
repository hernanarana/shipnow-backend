import mongoose, { Schema } from 'mongoose';
import { PACKAGE_LIMITS, SERVICE_TYPES, SHIPMENT_STATUS } from '../constants/index.js';
import { fileSchema } from './schemas/file.schema.js';

const addressSchema = new Schema(
  {
    street: { type: String, required: true, trim: true },
    city: { type: String, required: true, trim: true },
    province: { type: String, trim: true },
    postalCode: { type: String, required: true, trim: true },
    country: { type: String, default: 'Argentina', trim: true },
  },
  { _id: false },
);

const statusHistorySchema = new Schema(
  {
    status: { type: String, enum: Object.values(SHIPMENT_STATUS), required: true },
    note: { type: String, trim: true, maxlength: 300 },
    location: { type: String, trim: true, maxlength: 120 },
    changedAt: { type: Date, default: Date.now },
  },
  { _id: false },
);

const shipmentSchema = new Schema(
  {
    trackingNumber: { type: String, required: true, unique: true },
    sender: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    recipient: {
      name: { type: String, required: true, trim: true },
      phone: { type: String, trim: true },
      email: { type: String, trim: true, lowercase: true },
      address: { type: addressSchema, required: true },
    },
    origin: { type: addressSchema, required: true },
    package: {
      weightKg: {
        type: Number,
        required: true,
        min: PACKAGE_LIMITS.MIN_WEIGHT_KG,
        max: PACKAGE_LIMITS.MAX_WEIGHT_KG,
      },
      lengthCm: { type: Number, min: 0, max: PACKAGE_LIMITS.MAX_DIMENSION_CM },
      widthCm: { type: Number, min: 0, max: PACKAGE_LIMITS.MAX_DIMENSION_CM },
      heightCm: { type: Number, min: 0, max: PACKAGE_LIMITS.MAX_DIMENSION_CM },
      description: { type: String, trim: true, maxlength: 300 },
      declaredValue: { type: Number, min: 0 },
    },
    serviceType: { type: String, enum: Object.values(SERVICE_TYPES), default: SERVICE_TYPES.STANDARD },
    status: {
      type: String,
      enum: Object.values(SHIPMENT_STATUS),
      default: SHIPMENT_STATUS.PENDING,
      index: true,
    },
    statusHistory: { type: [statusHistorySchema], default: [] },
    cost: { type: Number, min: 0, required: true },
    estimatedDeliveryDate: { type: Date },
    deliveredAt: { type: Date },
    receipts: { type: [fileSchema], default: [] },
  },
  { timestamps: true, versionKey: false },
);

shipmentSchema.index({ createdAt: -1 });

export const ShipmentModel = mongoose.model('Shipment', shipmentSchema);
