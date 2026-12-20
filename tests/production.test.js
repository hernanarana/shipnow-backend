import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { expect } from 'chai';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { config } from '../src/config/env.config.js';
import { api, clearDatabase, createUser, expectError } from './helpers.js';

describe('Preparación para producción', () => {
  describe('GET /api/health', () => {
    it('devuelve estado, entorno, uptime y timestamp', async () => {
      const res = await api().get('/api/health');
      expect(res.status).to.equal(200);
      expect(res.body).to.include({ status: 'ok', environment: 'test', database: 'connected' });
      expect(res.body.uptimeSeconds).to.be.a('number');
      expect(new Date(res.body.timestamp).toString()).to.not.equal('Invalid Date');
    });

    it('no expone información sensible', async () => {
      const res = await api().get('/api/health');
      expect(Object.keys(res.body)).to.have.members(['status', 'environment', 'uptimeSeconds', 'timestamp', 'database']);
      expect(JSON.stringify(res.body)).to.not.match(/mongodb:\/\/|password|secret/i);
    });
  });

  describe('Endpoints internos', () => {
    // asi se arma la app en produccion (ENABLE_INTERNAL_ENDPOINTS=false)
    const prodApp = createApp({ internalEndpoints: false });

    it('con los endpoints internos apagados, mocks y loggerTest responden 404', async () => {
      expectError(await request(prodApp).get('/api/mocks/users?qty=1'), 404, 'ROUTE_NOT_FOUND');
      expectError(await request(prodApp).post('/api/mocks/seed').send({ qty: 1 }), 404, 'ROUTE_NOT_FOUND');
      expectError(await request(prodApp).get('/api/loggerTest'), 404, 'ROUTE_NOT_FOUND');
    });

    it('y tampoco aparecen en Swagger', async () => {
      const { body } = await request(prodApp).get('/api/docs.json');
      expect(Object.keys(body.paths).some((p) => p.startsWith('/api/mocks') || p === '/api/loggerTest')).to.equal(false);
      expect(body.tags.map((t) => t.name)).to.not.include.members(['Mocks', 'Logger']);
    });

    it('el resto de la API sigue funcionando', async () => {
      const res = await request(prodApp).get('/api/health');
      expect(res.status).to.equal(200);
    });

    it('Swagger se puede apagar con ENABLE_SWAGGER=false', async () => {
      const noDocs = createApp({ swagger: false });
      expectError(await request(noDocs).get('/api/docs.json'), 404, 'ROUTE_NOT_FOUND');
    });
  });

  describe('Respuestas y seguridad', () => {
    it('comprime las respuestas y agrega headers de seguridad', async () => {
      const res = await api().get('/api/docs.json').set('Accept-Encoding', 'gzip');
      expect(res.headers['content-encoding']).to.equal('gzip');
      const users = await api().get('/api/users');
      expect(users.headers['x-content-type-options']).to.equal('nosniff');
      expect(users.headers).to.not.have.property('x-powered-by');
    });

    it('los listados nunca devuelven más de 50 resultados', async () => {
      const res = await api().get('/api/users?limit=1000');
      expect(res.status).to.equal(200);
      expect(res.body.limit).to.equal(50);
    });

    it('rechaza bodies demasiado grandes', async () => {
      const res = await api().post('/api/users').send({ first_name: 'x'.repeat(200 * 1024) });
      expectError(res, 413, 'PAYLOAD_TOO_LARGE');
    });
  });

  describe('Límite de archivos por entidad', () => {
    beforeEach(clearDatabase);

    it('409 INVALID_STATE al superar el máximo de documentos de un usuario', async () => {
      const user = await createUser();
      const pdf = [Buffer.from('%PDF-1.4'), { filename: 'doc.pdf', contentType: 'application/pdf' }];
      for (let i = 0; i < 10; i += 1) {
        await api().post(`/api/users/${user._id}/documents`).field('documentType', 'address_proof').attach('file', ...pdf).expect(201);
      }
      const res = await api().post(`/api/users/${user._id}/documents`).field('documentType', 'address_proof').attach('file', ...pdf);
      expectError(res, 409, 'INVALID_STATE');
      expect(res.body.error.details).to.include({ max: 10 });
    });
  });

  describe('Variables críticas', () => {
    it('la app no arranca si falta MONGODB_URI y avisa cuál falta', function noArranca() {
      this.timeout(15000);
      const result = spawnSync(process.execPath, ['src/server.js'], {
        cwd: path.resolve('.'),
        env: {
          PATH: process.env.PATH,
          NODE_ENV: 'development',
          PORT: '8099',
          MONGODB_URI: '',
          LOG_DIR: path.join(config.uploadDir, 'logs-arranque'),
        },
        encoding: 'utf8',
        timeout: 10000,
      });
      expect(result.status).to.equal(1);
      expect(result.stdout + result.stderr).to.include('Faltan variables de entorno obligatorias: MONGODB_URI');
    });
  });
});
