import mongoose from 'mongoose';
import { config } from './env.config.js';
import { logger } from './logger.js';

export const isDbConnected = () => mongoose.connection.readyState === 1;

export const connectDB = async () => {
  mongoose.connection.on('disconnected', () => logger.warning('Se perdió la conexión con MongoDB'));
  mongoose.connection.on('reconnected', () => logger.info('Conexión con MongoDB recuperada'));

  await mongoose.connect(config.mongodbUri, { serverSelectionTimeoutMS: 10000 });
  logger.info(`Conexión a MongoDB establecida (base: ${mongoose.connection.name})`);
};
