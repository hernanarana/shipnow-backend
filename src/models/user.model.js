import mongoose, { Schema } from 'mongoose';
import { USER_ROLES } from '../constants/index.js';
import { fileSchema } from './schemas/file.schema.js';

const userSchema = new Schema(
  {
    first_name: { type: String, required: true, trim: true, maxlength: 60 },
    last_name: { type: String, required: true, trim: true, maxlength: 60 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true, select: false },
    phone: { type: String, trim: true, maxlength: 30 },
    role: { type: String, enum: Object.values(USER_ROLES), default: USER_ROLES.USER, index: true },
    documents: { type: [fileSchema], default: [] },
  },
  {
    timestamps: true,
    versionKey: false,
    toJSON: {
      transform: (_doc, ret) => {
        delete ret.password;
        return ret;
      },
    },
  },
);

export const UserModel = mongoose.model('User', userSchema);
