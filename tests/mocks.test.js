import { expect } from 'chai';
import { MOCKS, ORDER_PRIORITY, ORDER_STATUS, USER_ROLES } from '../src/constants/index.js';
import { api, clearDatabase, expectError } from './helpers.js';

describe('Mocks - /api/mocks', () => {
  beforeEach(clearDatabase);

  describe('GET /api/mocks/users', () => {
    it('genera la cantidad pedida con roles válidos y no los guarda', async () => {
      const res = await api().get('/api/mocks/users?qty=5');
      expect(res.status).to.equal(200);
      expect(res.body).to.be.an('array').with.length(5);
      for (const u of res.body) {
        expect(u).to.include.keys('_id', 'first_name', 'last_name', 'email', 'role');
        expect(Object.values(USER_ROLES)).to.include(u.role);
      }
      const saved = await api().get('/api/users');
      expect(saved.body.total).to.equal(0);
    });

    it(`sin qty genera ${MOCKS.DEFAULT_QTY}`, async () => {
      const res = await api().get('/api/mocks/users');
      expect(res.body).to.have.length(MOCKS.DEFAULT_QTY);
    });

    it('permite forzar el rol', async () => {
      const res = await api().get('/api/mocks/users?qty=3&role=admin');
      expect(res.body.every((u) => u.role === 'admin')).to.equal(true);
    });

    it('400 VALIDATION_ERROR con un rol inexistente', async () => {
      expectError(await api().get('/api/mocks/users?role=jefe'), 400, 'VALIDATION_ERROR');
    });

    for (const [qty, why] of [['-5', 'negativa'], ['0', 'cero'], ['abc', 'no numérica'], ['2.5', 'decimal'], ['9999', 'mayor al máximo']]) {
      it(`400 INVALID_MOCK_QUANTITY con cantidad ${why} (${qty})`, async () => {
        const res = await api().get(`/api/mocks/users?qty=${qty}`);
        expectError(res, 400, 'INVALID_MOCK_QUANTITY');
        expect(res.body.error.details).to.include({ min: 1, max: MOCKS.MAX_QTY });
      });
    }
  });

  describe('GET /api/mocks/couriers', () => {
    it('genera repartidores', async () => {
      const res = await api().get('/api/mocks/couriers?qty=3');
      expect(res.status).to.equal(200);
      expect(res.body).to.have.length(3);
      expect(res.body.every((u) => u.role === USER_ROLES.COURIER)).to.equal(true);
    });

    it('400 INVALID_MOCK_QUANTITY con cantidad inválida', async () => {
      expectError(await api().get('/api/mocks/couriers?qty=-1'), 400, 'INVALID_MOCK_QUANTITY');
    });
  });

  describe('GET /api/mocks/orders', () => {
    it('genera pedidos con estados y prioridades válidos y total coherente', async () => {
      const res = await api().get('/api/mocks/orders?qty=8');
      expect(res.status).to.equal(200);
      expect(res.body).to.have.length(8);
      for (const o of res.body) {
        expect(Object.values(ORDER_STATUS)).to.include(o.status);
        expect(Object.values(ORDER_PRIORITY)).to.include(o.priority);
        const total = o.items.reduce((acc, i) => acc + i.quantity * i.unitPrice, 0);
        expect(o.total).to.be.closeTo(total, 0.01);
      }
    });

    it('400 INVALID_MOCK_QUANTITY con cantidad inválida', async () => {
      expectError(await api().get('/api/mocks/orders?qty=0'), 400, 'INVALID_MOCK_QUANTITY');
    });
  });

  describe('GET /api/mocks/dataset', () => {
    it('arma un set con las relaciones correctas', async () => {
      const res = await api().get('/api/mocks/dataset?qty=6');
      expect(res.status).to.equal(200);
      const { customers, couriers, orders, deliveries } = res.body;
      expect(orders).to.have.length(6);
      expect(deliveries).to.have.length(6);
      const customerIds = new Set(customers.filter((c) => c.role === 'user').map((c) => c._id));
      const courierIds = new Set(couriers.map((c) => c._id));
      const orderIds = new Set(orders.map((o) => o._id));
      for (const o of orders) expect(customerIds.has(o.customer)).to.equal(true);
      for (const d of deliveries) {
        expect(orderIds.has(d.order)).to.equal(true);
        if (d.status === 'pending') expect(d.courier).to.equal(null);
        else expect(courierIds.has(d.courier)).to.equal(true);
      }
    });

    it('400 INVALID_MOCK_QUANTITY con cantidad inválida', async () => {
      expectError(await api().get('/api/mocks/dataset?qty=x'), 400, 'INVALID_MOCK_QUANTITY');
    });
  });

  describe('POST /api/mocks/seed', () => {
    it('inserta usuarios (type y qty por query)', async () => {
      const res = await api().post('/api/mocks/seed?type=users&qty=7');
      expect(res.status).to.equal(201);
      expect(res.body).to.deep.equal({ insertados: 7, coleccion: 'users' });
      const saved = await api().get('/api/users');
      expect(saved.body.total).to.equal(7);
    });

    it('inserta repartidores (type y qty por body)', async () => {
      const res = await api().post('/api/mocks/seed').send({ type: 'couriers', qty: 3 });
      expect(res.status).to.equal(201);
      expect(res.body).to.deep.equal({ insertados: 3, coleccion: 'users (couriers)' });
      const saved = await api().get('/api/users?role=courier');
      expect(saved.body.total).to.equal(3);
    });

    it('inserta pedidos con sus entregas usando los usuarios cargados', async () => {
      await api().post('/api/mocks/seed').send({ type: 'users', qty: 5 }).expect(201);
      await api().post('/api/mocks/seed').send({ type: 'couriers', qty: 2 }).expect(201);
      const res = await api().post('/api/mocks/seed').send({ type: 'orders', qty: 4 });
      expect(res.status).to.equal(201);
      expect(res.body).to.deep.equal({ insertados: 4, coleccion: 'orders', entregas: 4 });
      const orders = await api().get('/api/orders');
      expect(orders.body.total).to.equal(4);
    });

    it('inserta un set completo con type=all', async () => {
      const res = await api().post('/api/mocks/seed').send({ type: 'all', qty: 6 });
      expect(res.status).to.equal(201);
      expect(res.body.coleccion).to.equal('all');
      expect(res.body.insertados).to.include({ orders: 6, deliveries: 6 });
      expect(res.body.password).to.equal(MOCKS.PASSWORD);
    });

    it('400 MOCK_MISSING_DEPENDENCIES si se piden pedidos con la base vacía', async () => {
      expectError(await api().post('/api/mocks/seed').send({ type: 'orders', qty: 3 }), 400, 'MOCK_MISSING_DEPENDENCIES');
    });

    it('400 INVALID_MOCK_TYPE con un tipo inexistente', async () => {
      const res = await api().post('/api/mocks/seed').send({ type: 'gatos' });
      expectError(res, 400, 'INVALID_MOCK_TYPE');
      expect(res.body.error.details.allowed).to.include('users');
    });

    it('400 INVALID_MOCK_QUANTITY con cantidad negativa y no inserta nada', async () => {
      expectError(await api().post('/api/mocks/seed').send({ qty: -3 }), 400, 'INVALID_MOCK_QUANTITY');
      const saved = await api().get('/api/users');
      expect(saved.body.total).to.equal(0);
    });
  });
});
