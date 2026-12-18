import { expect } from 'chai';
import { SERVICE_TYPES, SHIPMENT_STATUS, SHIPMENT_STATUS_PATHS, USER_ROLES } from '../src/constants/index.js';
import { ShipmentModel } from '../src/models/shipment.model.js';
import { UserModel } from '../src/models/user.model.js';
import { api, clearDatabase, expectError } from './helpers.js';

describe('Mocks /api/mocks', () => {
  beforeEach(clearDatabase);

  describe('GET /api/mocks/users', () => {
    it('genera la cantidad pedida de usuarios consistentes con el modelo', async () => {
      const res = await api().get('/api/mocks/users?qty=10').expect(200);
      expect(res.body.count).to.equal(10);
      for (const user of res.body.payload) {
        expect(Object.values(USER_ROLES)).to.include(user.role);
        expect(user).to.not.have.property('password');
        await new UserModel({ ...user, password: 'hash' }).validate();
      }
    });

    it('usa 50 por defecto', async () => {
      const res = await api().get('/api/mocks/users').expect(200);
      expect(res.body.payload).to.have.length(50);
    });

    for (const qty of ['0', '-3', 'abc', '2.5', '100000']) {
      it(`rechaza qty=${qty}`, async () => {
        expectError(await api().get(`/api/mocks/users?qty=${qty}`), 400, 'INVALID_MOCK_QUANTITY');
      });
    }
  });

  describe('GET /api/mocks/shipments', () => {
    it('genera envíos válidos con historial coherente con su estado', async () => {
      const res = await api().get('/api/mocks/shipments?qty=25').expect(200);
      expect(res.body.payload).to.have.length(25);
      for (const shipment of res.body.payload) {
        expect(Object.values(SHIPMENT_STATUS)).to.include(shipment.status);
        expect(Object.values(SERVICE_TYPES)).to.include(shipment.serviceType);
        expect(shipment.statusHistory.map((h) => h.status)).to.deep.equal(SHIPMENT_STATUS_PATHS[shipment.status]);
        await new ShipmentModel(shipment).validate();
      }
    });

    it('rechaza una cantidad inválida', async () => {
      expectError(await api().get('/api/mocks/shipments?qty=0'), 400, 'INVALID_MOCK_QUANTITY');
    });
  });

  describe('POST /api/mocks/generateData', () => {
    it('inserta usuarios y envíos en la base', async () => {
      const res = await api().post('/api/mocks/generateData').send({ users: 5, shipments: 12 }).expect(201);
      expect(res.body.payload).to.include({ users: 5, shipments: 12, defaultPassword: 'coder123' });

      const users = await api().get('/api/users').expect(200);
      expect(users.body.pagination.totalDocs).to.equal(5);
      const shipments = await api().get('/api/shipments').expect(200);
      expect(shipments.body.pagination.totalDocs).to.equal(12);
    });

    it('permite generar solo envíos si ya hay usuarios', async () => {
      await api().post('/api/mocks/generateData').send({ users: 2 }).expect(201);
      const res = await api().post('/api/mocks/generateData').send({ shipments: 3 }).expect(201);
      expect(res.body.payload.shipments).to.equal(3);
    });

    it('rechaza generar envíos sin usuarios', async () => {
      expectError(await api().post('/api/mocks/generateData').send({ shipments: 3 }), 400, 'VALIDATION_ERROR');
    });

    it('rechaza cantidades inválidas o vacías', async () => {
      expectError(await api().post('/api/mocks/generateData').send({}), 400, 'INVALID_MOCK_QUANTITY');
      expectError(await api().post('/api/mocks/generateData').send({ users: -1 }), 400, 'INVALID_MOCK_QUANTITY');
      expectError(await api().post('/api/mocks/generateData').send({ users: 'muchos' }), 400, 'INVALID_MOCK_QUANTITY');
    });
  });
});
