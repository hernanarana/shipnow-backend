import crypto from 'node:crypto';
import { expect } from 'chai';
import mongoose from 'mongoose';
import request from 'supertest';
import app from '../src/app.js';

// supertest usa la app directamente, sin abrir un puerto
export const api = () => request(app);

export const FAKE_ID = '665f1c2b9a1e4b0012ab34cd';

// limpieza: se llama en el beforeEach de cada grupo, asi ningun test depende de otro
export const clearDatabase = async () => {
  await Promise.all(Object.values(mongoose.connection.collections).map((c) => c.deleteMany({})));
};

const uniq = () => crypto.randomUUID().slice(0, 8);

export const createUser = async (overrides = {}) => {
  const res = await api()
    .post('/api/users')
    .send({ first_name: 'Ana', last_name: 'Test', email: `ana.${uniq()}@test.com`, password: 'secreta123', ...overrides })
    .expect(201);
  return res.body.payload;
};

export const createProduct = async (overrides = {}) => {
  const res = await api()
    .post('/api/products')
    .send({ title: 'Caja de prueba', code: `TST-${uniq()}`, price: 1500, stock: 10, category: 'packaging', ...overrides })
    .expect(201);
  return res.body.payload;
};

export const address = { street: 'Calle Test 123', city: 'Rosario', postalCode: '2000' };

export const createOrder = async ({ customer, product, quantity = 1, ...overrides } = {}) => {
  const c = customer ?? (await createUser());
  const p = product ?? (await createProduct());
  const res = await api()
    .post('/api/orders')
    .send({ customerId: c._id, items: [{ productId: p._id, quantity }], shippingAddress: address, ...overrides })
    .expect(201);
  return res.body.payload;
};

// valida el formato de error del modulo de errores: status http, code, message y metadatos
export const expectError = (res, status, code) => {
  expect(res.status, JSON.stringify(res.body)).to.equal(status);
  expect(res.body).to.have.property('status', 'error');
  expect(res.body.error).to.be.an('object');
  expect(res.body.error).to.have.property('code', code);
  expect(res.body.error.message).to.be.a('string').and.not.be.empty;
  expect(res.body).to.include.keys('method', 'path', 'timestamp');
  expect(res.body.path).to.equal(res.req.path);
};

export const expectPaginated = (res) => {
  expect(res.status).to.equal(200);
  expect(res.body).to.include({ status: 'success' });
  expect(res.body.docs).to.be.an('array');
  expect(res.body).to.include.keys('total', 'page', 'limit', 'totalPages');
};
