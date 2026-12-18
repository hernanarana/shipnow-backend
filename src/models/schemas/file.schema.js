import { Schema } from 'mongoose';
import { FILE_CATEGORIES } from '../../constants/index.js';

// solo guardo los datos del archivo, el archivo queda en disco
export const fileSchema = new Schema(
  {
    category: { type: String, enum: Object.values(FILE_CATEGORIES), required: true },
    originalName: { type: String, required: true, trim: true },
    fileName: { type: String, required: true },
    path: { type: String, required: true },
    mimeType: { type: String, required: true },
    size: { type: Number, required: true, min: 0 },
    uploadedAt: { type: Date, default: Date.now },
  },
  { _id: true },
);
