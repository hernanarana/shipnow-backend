import { expect } from 'chai';
import mongoose from 'mongoose';
import { api, expectError } from './helpers.js';

describe('Logger - /api/loggerTest', () => {
  it('genera un log de cada nivel y devuelve la configuración', async () => {
    const res = await api().get('/api/loggerTest');
    expect(res.status).to.equal(200);
    expect(res.body.status).to.equal('success');
    expect(res.body.payload.levels).to.deep.equal(['debug', 'http', 'info', 'warning', 'error', 'fatal']);
    expect(res.body.payload).to.include({ environment: 'test' });
    expect(res.body.payload).to.include.keys('activeLevel', 'files');
  });
});

describe('Swagger - /api/docs', () => {
  it('sirve la interfaz de Swagger UI', async () => {
    const res = await api().get('/api/docs/');
    expect(res.status).to.equal(200);
    expect(res.headers['content-type']).to.include('text/html');
    expect(res.text).to.include('swagger-ui');
  });

  it('expone la especificación con info, tags y schemas', async () => {
    const res = await api().get('/api/docs.json');
    expect(res.status).to.equal(200);
    expect(res.body.openapi).to.match(/^3\./);
    expect(res.body.info).to.include({ title: 'ShipNow API' });
    expect(res.body.tags.map((t) => t.name)).to.include.members(['Users', 'Envíos', 'Deliveries', 'Health', 'Mocks', 'Logger']);
    expect(res.body.components.schemas).to.include.keys('User', 'Envio', 'OrderItem', 'Delivery', 'Error', 'SuccessResponse', 'Tracking');
  });

  it('cada ruta documentada existe en la API', async () => {
    const { body: spec } = await api().get('/api/docs.json');
    for (const [path, ops] of Object.entries(spec.paths)) {
      const url = path.replace(/\{[^}]+\}/g, '665f1c2b9a1e4b0012ab34cd');
      for (const method of Object.keys(ops).filter((m) => m !== 'parameters')) {
        const res = await api()[method](url).send({});
        expect(res.body?.error?.code, `${method.toUpperCase()} ${path}`).to.not.equal('ROUTE_NOT_FOUND');
      }
    }
  });
});

describe('Errores generales', () => {
  it('404 ROUTE_NOT_FOUND en una ruta inexistente', async () => {
    const res = await api().get('/api/no-existe');
    expectError(res, 404, 'ROUTE_NOT_FOUND');
    expect(res.body.method).to.equal('GET');
  });

  // estos dos casos estan documentados en Swagger, asi que tambien se prueban
  describe('con MongoDB caído', () => {
    before(async () => {
      mongoose.set('bufferTimeoutMS', 500);
      await mongoose.disconnect();
    });

    after(async () => {
      mongoose.set('bufferTimeoutMS', 10000);
      await mongoose.connect(globalThis.TEST_MONGO_URI);
    });

    it('503 DATABASE_UNAVAILABLE al consultar', async () => {
      expectError(await api().get('/api/users'), 503, 'DATABASE_UNAVAILABLE');
    });

    it('500 MOCK_INSERT_FAILED al cargar mocks', async () => {
      const res = await api().post('/api/mocks/seed').send({ type: 'users', qty: 2 });
      expectError(res, 500, 'MOCK_INSERT_FAILED');
      expect(res.body.error.details).to.include({ collection: 'users' });
    });
  });
});
