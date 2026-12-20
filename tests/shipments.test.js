import { expect } from 'chai';
import { address, api, clearDatabase, createOrder, createProduct, createUser, expectError, FAKE_ID } from './helpers.js';

// los pedidos son los envios de ShipNow: aca va el flujo completo y lo que se agrego para la entrega final
describe('Envíos - flujo completo, edición, borrado y tracking', () => {
  beforeEach(clearDatabase);

  describe('Flujo principal', () => {
    it('crea un envío, lo edita, lo lleva hasta entregado y el tracking muestra todo el recorrido', async () => {
      const customer = await createUser();
      const product = await createProduct({ price: 2000, stock: 5 });

      // 1. alta
      const created = await api()
        .post('/api/orders')
        .send({ customerId: customer._id, items: [{ productId: product._id, quantity: 2 }], shippingAddress: address })
        .expect(201);
      const envio = created.body.payload;
      expect(envio).to.include({ status: 'pending', priority: 'normal', total: 4000 });
      expect(envio.code).to.match(/^PED-[A-Z0-9]{8}$/);
      expect(envio.history.map((h) => h.status)).to.deep.equal(['pending']);

      // 2. edicion: cambia la direccion y la prioridad
      const nueva = { street: 'San Martín 1200', city: 'Córdoba', postalCode: '5000' };
      const edited = await api().put(`/api/orders/${envio._id}`).send({ priority: 'urgent', shippingAddress: nueva }).expect(200);
      expect(edited.body.payload).to.include({ priority: 'urgent', status: 'pending' });
      expect(edited.body.payload.shippingAddress).to.include(nueva);

      // 3. estados hasta entregado
      for (const status of ['preparing', 'in_transit', 'delivered']) {
        await api().patch(`/api/orders/${envio._id}/status`).send({ status }).expect(200);
      }

      // 4. lo persistido coincide
      const detail = await api().get(`/api/orders/${envio._id}`).expect(200);
      expect(detail.body.payload).to.include({ status: 'delivered', priority: 'urgent' });
      expect(detail.body.payload.shippingAddress.city).to.equal('Córdoba');

      // 5. tracking por codigo
      const track = await api().get(`/api/orders/tracking/${envio.code}`).expect(200);
      const t = track.body.payload;
      expect(t).to.include({ code: envio.code, status: 'delivered', destinationCity: 'Córdoba' });
      expect(t.history.map((h) => h.status)).to.deep.equal(['pending', 'preparing', 'in_transit', 'delivered']);
      expect(t.delivery.status).to.equal('completed');
      expect(t.delivery.deliveredAt).to.be.a('string');
    });
  });

  describe('PUT /api/orders/:oid', () => {
    it('cambia solo la prioridad', async () => {
      const order = await createOrder();
      const res = await api().put(`/api/orders/${order._id}`).send({ priority: 'high' });
      expect(res.status).to.equal(200);
      expect(res.body.payload.priority).to.equal('high');
      expect(res.body.payload.shippingAddress).to.include(address);
    });

    it('se puede editar mientras está preparing', async () => {
      const order = await createOrder();
      await api().patch(`/api/orders/${order._id}/status`).send({ status: 'preparing' }).expect(200);
      const res = await api().put(`/api/orders/${order._id}`).send({ priority: 'low' });
      expect(res.status).to.equal(200);
      expect(res.body.payload).to.include({ priority: 'low', status: 'preparing' });
    });

    it('409 INVALID_STATE si el envío ya salió', async () => {
      const order = await createOrder();
      for (const status of ['preparing', 'in_transit']) {
        await api().patch(`/api/orders/${order._id}/status`).send({ status }).expect(200);
      }
      const res = await api().put(`/api/orders/${order._id}`).send({ priority: 'urgent' });
      expectError(res, 409, 'INVALID_STATE');
      expect(res.body.error.details).to.include({ currentStatus: 'in_transit' });
    });

    it('400 VALIDATION_ERROR si se intenta editar el estado, los items o el total', async () => {
      const order = await createOrder();
      const res = await api().put(`/api/orders/${order._id}`).send({ status: 'delivered', total: 1 });
      expectError(res, 400, 'VALIDATION_ERROR');
      const detail = await api().get(`/api/orders/${order._id}`);
      expect(detail.body.payload).to.include({ status: 'pending', total: order.total });
    });

    it('400 VALIDATION_ERROR con el body vacío, una dirección incompleta o una prioridad inválida', async () => {
      const order = await createOrder();
      expectError(await api().put(`/api/orders/${order._id}`).send({}), 400, 'VALIDATION_ERROR');
      expectError(await api().put(`/api/orders/${order._id}`).send({ shippingAddress: { city: 'Rosario' } }), 400, 'VALIDATION_ERROR');
      expectError(await api().put(`/api/orders/${order._id}`).send({ priority: 'ya' }), 400, 'VALIDATION_ERROR');
    });

    it('404 ORDER_NOT_FOUND y 400 INVALID_ID', async () => {
      expectError(await api().put(`/api/orders/${FAKE_ID}`).send({ priority: 'high' }), 404, 'ORDER_NOT_FOUND');
      expectError(await api().put('/api/orders/123').send({ priority: 'high' }), 400, 'INVALID_ID');
    });
  });

  describe('DELETE /api/orders/:oid', () => {
    it('borra un envío pendiente, devuelve el stock y borra su entrega', async () => {
      const product = await createProduct({ stock: 3 });
      const order = await createOrder({ product, quantity: 3 });
      const sinStock = await api().get(`/api/products/${product._id}`);
      expect(sinStock.body.payload).to.include({ stock: 0, status: 'out_of_stock' });

      const res = await api().delete(`/api/orders/${order._id}`);
      expect(res.status).to.equal(200);
      expect(res.body.payload).to.include({ _id: order._id, code: order.code });

      expectError(await api().get(`/api/orders/${order._id}`), 404, 'ORDER_NOT_FOUND');
      const p = await api().get(`/api/products/${product._id}`);
      expect(p.body.payload).to.include({ stock: 3, status: 'available' });
      const deliveries = await api().get('/api/deliveries');
      expect(deliveries.body.total).to.equal(0);
    });

    it('borra un envío cancelado', async () => {
      const order = await createOrder();
      await api().patch(`/api/orders/${order._id}/status`).send({ status: 'cancelled' }).expect(200);
      await api().delete(`/api/orders/${order._id}`).expect(200);
    });

    it('409 INVALID_STATE si el envío está en curso', async () => {
      const order = await createOrder();
      await api().patch(`/api/orders/${order._id}/status`).send({ status: 'preparing' }).expect(200);
      const res = await api().delete(`/api/orders/${order._id}`);
      expectError(res, 409, 'INVALID_STATE');
      expect(res.body.error.details.deletableStatuses).to.have.members(['pending', 'cancelled']);
      await api().get(`/api/orders/${order._id}`).expect(200);
    });

    it('404 ORDER_NOT_FOUND si no existe', async () => {
      expectError(await api().delete(`/api/orders/${FAKE_ID}`), 404, 'ORDER_NOT_FOUND');
    });
  });

  describe('GET /api/orders/tracking/:code', () => {
    it('no expone datos del cliente y acepta el código en minúsculas', async () => {
      const customer = await createUser();
      const order = await createOrder({ customer });
      const res = await api().get(`/api/orders/tracking/${order.code.toLowerCase()}`);
      expect(res.status).to.equal(200);
      expect(res.body.payload).to.include({ code: order.code, status: 'pending' });
      expect(res.body.payload.delivery).to.include({ status: 'pending', courier: null });
      const json = JSON.stringify(res.body);
      expect(json).to.not.include(customer.email);
      expect(res.body.payload).to.not.have.any.keys('customer', 'items', 'total', 'shippingAddress');
    });

    it('400 VALIDATION_ERROR con un código mal formado', async () => {
      expectError(await api().get('/api/orders/tracking/hola'), 400, 'VALIDATION_ERROR');
    });

    it('404 ORDER_NOT_FOUND si no hay envío con ese código', async () => {
      expectError(await api().get('/api/orders/tracking/PED-00000000'), 404, 'ORDER_NOT_FOUND');
    });

    it('los envíos generados con mocks traen un recorrido coherente con su estado', async () => {
      await api().post('/api/mocks/seed').send({ type: 'all', qty: 20 }).expect(201);
      const list = await api().get('/api/orders?limit=20');
      for (const o of list.body.docs) {
        const t = (await api().get(`/api/orders/tracking/${o.code}`).expect(200)).body.payload;
        expect(t.history[0].status).to.equal('pending');
        expect(t.history.at(-1).status).to.equal(o.status);
      }
    });
  });
});
