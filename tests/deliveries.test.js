import { expect } from 'chai';
import { api, clearDatabase, createOrder, expectError, expectPaginated } from './helpers.js';

describe('Deliveries - /api/deliveries', () => {
  beforeEach(clearDatabase);

  it('lista las entregas con su pedido', async () => {
    const order = await createOrder();
    const res = await api().get('/api/deliveries');
    expectPaginated(res);
    expect(res.body.total).to.equal(1);
    const delivery = res.body.docs[0];
    expect(delivery).to.include.keys('_id', 'order', 'courier', 'status');
    expect(delivery.order).to.include({ _id: order._id, code: order.code, status: 'pending' });
  });

  it('las entregas cargadas con mocks tienen repartidor si no están pendientes', async () => {
    await api().post('/api/mocks/seed').send({ type: 'all', qty: 15 }).expect(201);
    const res = await api().get('/api/deliveries?limit=50');
    expectPaginated(res);
    for (const d of res.body.docs) {
      if (d.status === 'pending') expect(d.courier).to.equal(null);
      else expect(d.courier.role).to.equal('courier');
    }
  });

  it('filtra por estado', async () => {
    await createOrder();
    const res = await api().get('/api/deliveries?status=completed');
    expectPaginated(res);
    expect(res.body.docs).to.have.length(0);
  });

  it('400 VALIDATION_ERROR con un estado inexistente', async () => {
    expectError(await api().get('/api/deliveries?status=perdida'), 400, 'VALIDATION_ERROR');
  });

  it('400 INVALID_PAGINATION con limit inválido', async () => {
    expectError(await api().get('/api/deliveries?limit=-5'), 400, 'INVALID_PAGINATION');
  });
});
