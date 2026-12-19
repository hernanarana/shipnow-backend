import mongoose from 'mongoose';
import { config } from './env.config.js';

export const connectDB = async () => {
  await mongoose.connect(config.mongodbUri, { serverSelectionTimeoutMS: 10000 });
  console.log(`MongoDB conectado (${mongoose.connection.name})`);
};
