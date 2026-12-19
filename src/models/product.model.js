import mongoose, { Schema } from 'mongoose';
import { PRODUCT_CATEGORIES, PRODUCT_STATUS } from '../constants/index.js';

const productSchema = new Schema(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, trim: true },
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    price: { type: Number, required: true, min: 0 },
    stock: { type: Number, required: true, min: 0, default: 0 },
    weightKg: { type: Number, min: 0 },
    category: { type: String, enum: Object.values(PRODUCT_CATEGORIES), default: PRODUCT_CATEGORIES.OTHER },
    status: { type: String, enum: Object.values(PRODUCT_STATUS), default: PRODUCT_STATUS.AVAILABLE },
  },
  { timestamps: true, versionKey: false },
);

export const ProductModel = mongoose.model('Product', productSchema);
