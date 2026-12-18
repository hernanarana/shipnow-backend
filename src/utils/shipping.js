import crypto from 'node:crypto';
import { PRICING, SERVICE_TYPES, TRACKING_PREFIX } from '../constants/index.js';

// ej: SN-20261207-7F3A9C21
export const generateTrackingNumber = (date = new Date()) => {
  const ymd = date.toISOString().slice(0, 10).replaceAll('-', '');
  const random = crypto.randomBytes(4).toString('hex').toUpperCase();
  return `${TRACKING_PREFIX}-${ymd}-${random}`;
};

export const calculateCost = (serviceType = SERVICE_TYPES.STANDARD, weightKg = 0) => {
  const tariff = PRICING[serviceType] ?? PRICING[SERVICE_TYPES.STANDARD];
  return Math.round((tariff.base + tariff.perKg * Math.ceil(weightKg)) * 100) / 100;
};

export const estimateDeliveryDate = (serviceType = SERVICE_TYPES.STANDARD, from = new Date()) => {
  const tariff = PRICING[serviceType] ?? PRICING[SERVICE_TYPES.STANDARD];
  const date = new Date(from);
  date.setDate(date.getDate() + tariff.days);
  date.setHours(20, 0, 0, 0);
  return date;
};
