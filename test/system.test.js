import { expect } from 'chai';
import { api, expectError } from './helpers.js';

describe('Sistema: health check, Swagger, logger y errores globales', () => {
  describe('GET /api/health', () => {
    it('responde 200 con el estado del servicio y la base conectada', async () => {
      const res = await api().get('/api/health').expect(200);
      expect(res.body.status).to.equal('success');
      expect(res.body.payload).to.include({ status: 'ok', database: 'connected', environment: 'test' });
      expect(res.body.payload).to.have.property('uptimeSeconds').that.is.a('number');
    });
  });

  describe('Swagger /api/docs', () => {
    it('sirve la interfaz interactiva', async () => {
      const res = await api().get('/api/docs/').expect(200);
      expect(res.headers['content-type']).to.include('text/html');
      expect(res.text).to.include('swagger-ui');
    });

    it('expone la especificación con schemas de Envío, Usuario, Error y respuesta exitosa', async () => {
      const res = await api().get('/api/docs.json').expect(200);
      expect(res.body.openapi).to.match(/^3\./);
      expect(res.body.components.schemas).to.include.keys('Shipment', 'User', 'Error', 'SuccessResponse');
    });

    it('documenta los endpoints principales', async () => {
      const { body } = await api().get('/api/docs.json').expect(200);
      expect(body.paths).to.include.keys(
        '/api/health',
        '/api/users',
        '/api/users/{uid}',
        '/api/users/{uid}/documents',
        '/api/shipments',
        '/api/shipments/{sid}',
        '/api/shipments/{sid}/status',
        '/api/shipments/{sid}/receipts',
        '/api/tracking/{trackingNumber}',
        '/api/deliveries',
        '/api/deliveries/{did}/complete',
        '/api/deliveries/{did}/proofs',
        '/api/mocks/users',
        '/api/mocks/shipments',
        '/api/mocks/generateData',
        '/api/loggerTest',
      );
    });

    it('cada ruta documentada existe en la API (no devuelve ROUTE_NOT_FOUND)', async () => {
      const { body } = await api().get('/api/docs.json').expect(200);
      const sampleId = '665f1c2b9a1e4b0012ab34cd';
      for (const [rawPath, operations] of Object.entries(body.paths)) {
        const url = rawPath.replace(/\{trackingNumber\}/, 'SN-TEST').replace(/\{[a-z]+\}/g, sampleId);
        for (const method of Object.keys(operations).filter((m) => ['get', 'post', 'put', 'patch', 'delete'].includes(m))) {
          const res = await api()[method](url).send({});
          expect(res.body?.error?.code, `${method.toUpperCase()} ${url}`).to.not.equal('ROUTE_NOT_FOUND');
        }
      }
    });
  });

  describe('GET /api/loggerTest', () => {
    it('emite logs de todos los niveles', async () => {
      const res = await api().get('/api/loggerTest').expect(200);
      expect(res.body.payload.levels).to.have.members(['debug', 'http', 'info', 'warning', 'error', 'fatal']);
    });
  });

  describe('Manejo global de errores', () => {
    it('devuelve 404 JSON estandarizado para rutas inexistentes', async () => {
      const res = await api().get('/api/no-existe');
      expectError(res, 404, 'ROUTE_NOT_FOUND');
      expect(res.body.path).to.equal('/api/no-existe');
    });

    it('devuelve 400 cuando el JSON está mal formado', async () => {
      const res = await api().post('/api/users').set('Content-Type', 'application/json').send('{"email": ');
      expectError(res, 400, 'VALIDATION_ERROR');
    });

    it('devuelve 413 cuando el cuerpo supera el límite', async () => {
      const res = await api().post('/api/users').send({ first_name: 'x'.repeat(200 * 1024) });
      expectError(res, 413, 'PAYLOAD_TOO_LARGE');
    });
  });
});
