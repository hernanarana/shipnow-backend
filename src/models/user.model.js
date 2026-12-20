import mongoose, { Schema } from 'mongoose';
import { USER_ROLES } from '../constants/index.js';
import { fileSchema } from './schemas/file.schema.js';

const userSchema = new Schema(
  {
    first_name: { type: String, required: true, trim: true },
    last_name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true, select: false },
    role: { type: String, enum: Object.values(USER_ROLES), default: USER_ROLES.USER, index: true },
    active: { type: Boolean, default: true },
    documents: { type: [fileSchema], default: [] },
  },
  { timestamps: true, versionKey: false },
);

export const UserModel = mongoose.model('User', userSchema);
