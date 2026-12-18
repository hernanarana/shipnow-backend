import crypto from 'node:crypto';
import mongoose from 'mongoose';
import request from 'supertest';
import app from '../src/app.js';

export const api = () => request(app);

export const clearDatabase = async () => {
  await Promise.all(Object.values(mongoose.connection.collections).map((c) => c.deleteMany({})));
};

export const userPayload = (overrides = {}) => ({
  first_name: 'Ana',
  last_name: 'García',
  email: `ana.${crypto.randomUUID().slice(0, 8)}@shipnow.test`,
  password: 'secreta123',
  ...overrides,
});

export const createUser = async (overrides = {}) => {
  const res = await api().post('/api/users').send(userPayload(overrides)).expect(201);
  return res.body.payload;
};

export const shipmentPayload = (senderId, overrides = {}) => ({
  sender: senderId,
  recipient: {
    name: 'Juan Pérez',
    phone: '+54 11 5555-5555',
    address: { street: 'Av. Corrientes 1234', city: 'Buenos Aires', province: 'CABA', postalCode: '1043' },
  },
  origin: { street: 'Bv. San Juan 500', city: 'Córdoba', province: 'Córdoba', postalCode: '5000' },
  package: { weightKg: 2.5, lengthCm: 30, widthCm: 20, heightCm: 15, description: 'Libros' },
  serviceType: 'express',
  ...overrides,
});

export const createShipment = async (senderId, overrides = {}) => {
  const res = await api().post('/api/shipments').send(shipmentPayload(senderId, overrides)).expect(201);
  return res.body.payload;
};

export const setStatus = (shipmentId, status) =>
  api().patch(`/api/shipments/${shipmentId}/status`).send({ status }).expect(200);

export const fakeId = () => new mongoose.Types.ObjectId().toString();

export const files = {
  pdf: () => [Buffer.from('%PDF-1.4\n% ShipNow test\n%%EOF'), { filename: 'documento.pdf', contentType: 'application/pdf' }],
  png: () => [
    Buffer.from('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c489', 'hex'),
    { filename: 'foto.png', contentType: 'image/png' },
  ],
  txt: () => [Buffer.from('no permitido'), { filename: 'notas.txt', contentType: 'text/plain' }],
  big: (mb) => [Buffer.alloc(mb * 1024 * 1024 + 1, 0), { filename: 'grande.pdf', contentType: 'application/pdf' }],
};

export const expectError = (res, status, code) => {
  if (res.status !== status || res.body?.error?.code !== code) {
    throw new Error(`Se esperaba ${status}/${code} y llegó ${res.status}: ${JSON.stringify(res.body)}`);
  }
  if (res.body.status !== 'error' || typeof res.body.error.message !== 'string' || !res.body.timestamp) {
    throw new Error(`Formato de error inválido: ${JSON.stringify(res.body)}`);
  }
};
