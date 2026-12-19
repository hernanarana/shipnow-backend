import { expect } from 'chai';
import {
  address,
  api,
  clearDatabase,
  createOrder,
  createProduct,
  createUser,
  expectError,
  expectPaginated,
  FAKE_ID,
} from './helpers.js';

describe('Orders - /api/orders', () => {
  beforeEach(clearDatabase);

  describe('POST /api/orders', () => {
    it('crea el pedido, calcula el total, descuenta stock y crea la entrega pendiente', async () => {
      const customer = await createUser();
      const product = await createProduct({ price: 1500, stock: 5 });

      const res = await api()
        .post('/api/orders')
        .send({ customerId: customer._id, items: [{ productId: product._id, quantity: 2 }], priority: 'high', shippingAddress: address });

      expect(res.status).to.equal(201);
      expect(res.body.status).to.equal('success');
      const order = res.body.payload;
      expect(order.code).to.match(/^PED-[0-9A-F]{8}$/);
      expect(order).to.include({ customer: customer._id, total: 3000, status: 'pending', priority: 'high' });
      expect(order.items).to.have.length(1);
      expect(order.items[0]).to.include({ product: product._id, quantity: 2, unitPrice: 1500 });
      expect(order.shippingAddress).to.include(address);

      const stock = await api().get(`/api/products/${product._id}`);
      expect(stock.body.payload.stock).to.equal(3);

      const deliveries = await api().get('/api/deliveries');
      expect(deliveries.body.docs).to.have.length(1);
      expect(deliveries.body.docs[0]).to.include({ status: 'pending', courier: null });
      expect(deliveries.body.docs[0].order.code).to.equal(order.code);
    });

    it('si se vende todo el stock, el producto pasa a out_of_stock', async () => {
      const product = await createProduct({ stock: 2 });
      await createOrder({ product, quantity: 2 });
      const res = await api().get(`/api/products/${product._id}`);
      expect(res.body.payload).to.include({ stock: 0, status: 'out_of_stock' });
    });

    it('400 VALIDATION_ERROR con datos incompletos', async () => {
      const res = await api().post('/api/orders').send({ items: [] });
      expectError(res, 400, 'VALIDATION_ERROR');
      expect(res.body.error.details).to.be.an('array').that.includes('items tiene que tener al menos un producto');
    });

    it('400 VALIDATION_ERROR si el cliente no tiene rol user', async () => {
      const courier = await createUser({ role: 'courier' });
      const product = await createProduct();
      const res = await api()
        .post('/api/orders')
        .send({ customerId: courier._id, items: [{ productId: product._id, quantity: 1 }], shippingAddress: address });
      expectError(res, 400, 'VALIDATION_ERROR');
    });

    it('400 INVALID_ID con un id de cliente mal formado', async () => {
      const product = await createProduct();
      const res = await api()
        .post('/api/orders')
        .send({ customerId: 'abc', items: [{ productId: product._id, quantity: 1 }], shippingAddress: address });
      expectError(res, 400, 'INVALID_ID');
    });

    it('404 USER_NOT_FOUND si el cliente no existe', async () => {
      const product = await createProduct();
      const res = await api()
        .post('/api/orders')
        .send({ customerId: FAKE_ID, items: [{ productId: product._id, quantity: 1 }], shippingAddress: address });
      expectError(res, 404, 'USER_NOT_FOUND');
    });

    it('404 PRODUCT_NOT_FOUND si un producto no existe', async () => {
      const customer = await createUser();
      const res = await api()
        .post('/api/orders')
        .send({ customerId: customer._id, items: [{ productId: FAKE_ID, quantity: 1 }], shippingAddress: address });
      expectError(res, 404, 'PRODUCT_NOT_FOUND');
    });

    it('409 INVALID_STATE si no hay stock suficiente (y no descuenta nada)', async () => {
      const customer = await createUser();
      const product = await createProduct({ stock: 1 });
      const res = await api()
        .post('/api/orders')
        .send({ customerId: customer._id, items: [{ productId: product._id, quantity: 3 }], shippingAddress: address });
      expectError(res, 409, 'INVALID_STATE');
      expect(res.body.error.details).to.include({ requested: 3, available: 1 });
      const after = await api().get(`/api/products/${product._id}`);
      expect(after.body.payload.stock).to.equal(1);
    });
  });

  describe('GET /api/orders', () => {
    it('lista los pedidos con los datos del cliente', async () => {
      await createOrder();
      await createOrder({ priority: 'urgent' });
      const res = await api().get('/api/orders');
      expectPaginated(res);
      expect(res.body.total).to.equal(2);
      for (const order of res.body.docs) {
        expect(order).to.include.keys('_id', 'code', 'customer', 'total', 'status', 'priority');
        expect(order.customer).to.include.keys('first_name', 'last_name', 'email');
      }
    });

    it('filtra por prioridad', async () => {
      await createOrder();
      await createOrder({ priority: 'urgent' });
      const res = await api().get('/api/orders?priority=urgent');
      expectPaginated(res);
      expect(res.body.docs).to.have.length(1);
      expect(res.body.docs[0].priority).to.equal('urgent');
    });

    it('400 VALIDATION_ERROR con un estado inexistente', async () => {
      expectError(await api().get('/api/orders?status=volando'), 400, 'VALIDATION_ERROR');
    });
  });

  describe('GET /api/orders/:oid', () => {
    it('devuelve el pedido con sus items', async () => {
      const order = await createOrder({ quantity: 2 });
      const res = await api().get(`/api/orders/${order._id}`);
      expect(res.status).to.equal(200);
      expect(res.body.payload).to.include({ _id: order._id, code: order.code, total: order.total });
      expect(res.body.payload.items).to.have.length(1);
      expect(res.body.payload.customer).to.include.keys('email');
    });

    it('404 ORDER_NOT_FOUND si no existe', async () => {
      expectError(await api().get(`/api/orders/${FAKE_ID}`), 404, 'ORDER_NOT_FOUND');
    });

    it('400 INVALID_ID con un id mal formado', async () => {
      expectError(await api().get('/api/orders/abc'), 400, 'INVALID_ID');
    });
  });

  describe('PATCH /api/orders/:oid/status', () => {
    it('cambia el estado y la entrega acompaña al pedido', async () => {
      const order = await createOrder();
      const res = await api().patch(`/api/orders/${order._id}/status`).send({ status: 'preparing' });
      expect(res.status).to.equal(200);
      expect(res.body.payload).to.include({ _id: order._id, status: 'preparing' });

      const deliveries = await api().get('/api/deliveries');
      expect(deliveries.body.docs[0].status).to.equal('assigned');
    });

    it('recorre el ciclo completo hasta delivered', async () => {
      const order = await createOrder();
      for (const status of ['preparing', 'in_transit', 'delivered']) {
        const res = await api().patch(`/api/orders/${order._id}/status`).send({ status });
        expect(res.status).to.equal(200);
        expect(res.body.payload.status).to.equal(status);
      }
      const deliveries = await api().get('/api/deliveries');
      expect(deliveries.body.docs[0].status).to.equal('completed');
      expect(deliveries.body.docs[0]).to.have.property('deliveredAt');
    });

    it('409 INVALID_STATE con un cambio no permitido, indicando los permitidos', async () => {
      const order = await createOrder();
      const res = await api().patch(`/api/orders/${order._id}/status`).send({ status: 'delivered' });
      expectError(res, 409, 'INVALID_STATE');
      expect(res.body.error.details).to.deep.include({ currentStatus: 'pending', allowed: ['preparing', 'cancelled'] });
    });

    it('409 INVALID_STATE si el pedido ya está finalizado', async () => {
      const order = await createOrder();
      await api().patch(`/api/orders/${order._id}/status`).send({ status: 'cancelled' }).expect(200);
      expectError(await api().patch(`/api/orders/${order._id}/status`).send({ status: 'preparing' }), 409, 'INVALID_STATE');
    });

    it('400 VALIDATION_ERROR con un estado inexistente', async () => {
      const order = await createOrder();
      expectError(await api().patch(`/api/orders/${order._id}/status`).send({ status: 'volando' }), 400, 'VALIDATION_ERROR');
    });

    it('404 ORDER_NOT_FOUND si el pedido no existe', async () => {
      expectError(await api().patch(`/api/orders/${FAKE_ID}/status`).send({ status: 'preparing' }), 404, 'ORDER_NOT_FOUND');
    });
  });
});
