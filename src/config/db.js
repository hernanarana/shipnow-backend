import mongoose from 'mongoose';
import { logger } from '../utils/logger.js';

mongoose.set('strictQuery', true);

export const connectDB = async (uri) => {
  mongoose.connection.on('disconnected', () => logger.warning('MongoDB desconectado'));
  mongoose.connection.on('reconnected', () => logger.info('MongoDB reconectado'));
  mongoose.connection.on('error', (err) => logger.error(`Error de MongoDB: ${err.message}`));

  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 10_000,
    maxPoolSize: 20,
  });
  logger.info(`MongoDB conectado (${mongoose.connection.name})`);
  return mongoose.connection;
};

export const disconnectDB = async () => {
  await mongoose.disconnect();
  logger.info('MongoDB: conexión cerrada');
};

export const isDbConnected = () => mongoose.connection.readyState === 1;
