import { expect } from 'chai';
import { api, clearDatabase, createProduct, expectError, expectPaginated, FAKE_ID } from './helpers.js';

describe('Products - /api/products', () => {
  beforeEach(clearDatabase);

  describe('GET /api/products', () => {
    it('por defecto lista solo productos con stock', async () => {
      await createProduct({ stock: 5 });
      await createProduct({ stock: 0 });
      const res = await api().get('/api/products');
      expectPaginated(res);
      expect(res.body.total).to.equal(1);
      expect(res.body.docs[0]).to.include.keys('_id', 'title', 'code', 'price', 'stock', 'status');
      expect(res.body.docs[0].stock).to.be.above(0);
    });

    it('con all=true lista todos', async () => {
      await createProduct({ stock: 5 });
      await createProduct({ stock: 0 });
      const res = await api().get('/api/products?all=true');
      expectPaginated(res);
      expect(res.body.total).to.equal(2);
    });

    it('400 VALIDATION_ERROR con una categoría inexistente', async () => {
      expectError(await api().get('/api/products?category=autos'), 400, 'VALIDATION_ERROR');
    });
  });

  describe('POST /api/products', () => {
    it('crea el producto y calcula el estado según el stock', async () => {
      const res = await api().post('/api/products').send({ title: 'Cinta', code: 'cin-1', price: 500, stock: 0 });
      expect(res.status).to.equal(201);
      expect(res.body.payload).to.include({ code: 'CIN-1', status: 'out_of_stock', stock: 0 });
    });

    it('400 VALIDATION_ERROR con datos incompletos', async () => {
      const res = await api().post('/api/products').send({ title: 'Sin precio' });
      expectError(res, 400, 'VALIDATION_ERROR');
      expect(res.body.error.details).to.be.an('array');
    });

    it('409 DUPLICATE_PRODUCT_CODE si el código ya existe', async () => {
      const p = await createProduct();
      expectError(await api().post('/api/products').send({ title: 'Otro', code: p.code, price: 1 }), 409, 'DUPLICATE_PRODUCT_CODE');
    });
  });

  describe('GET /api/products/:pid', () => {
    it('devuelve el producto', async () => {
      const p = await createProduct();
      const res = await api().get(`/api/products/${p._id}`);
      expect(res.status).to.equal(200);
      expect(res.body.payload).to.include({ _id: p._id, code: p.code });
    });

    it('404 PRODUCT_NOT_FOUND si no existe', async () => {
      expectError(await api().get(`/api/products/${FAKE_ID}`), 404, 'PRODUCT_NOT_FOUND');
    });

    it('400 INVALID_ID con un id mal formado', async () => {
      expectError(await api().get('/api/products/abc'), 400, 'INVALID_ID');
    });
  });

  describe('PUT /api/products/:pid', () => {
    it('al dejar el stock en 0 pasa a out_of_stock', async () => {
      const p = await createProduct({ stock: 3 });
      const res = await api().put(`/api/products/${p._id}`).send({ stock: 0 });
      expect(res.status).to.equal(200);
      expect(res.body.payload).to.include({ stock: 0, status: 'out_of_stock' });
    });

    it('404 PRODUCT_NOT_FOUND si no existe', async () => {
      expectError(await api().put(`/api/products/${FAKE_ID}`).send({ price: 1 }), 404, 'PRODUCT_NOT_FOUND');
    });

    it('409 DUPLICATE_PRODUCT_CODE si el código es de otro producto', async () => {
      const [a, b] = await Promise.all([createProduct(), createProduct()]);
      expectError(await api().put(`/api/products/${a._id}`).send({ code: b.code }), 409, 'DUPLICATE_PRODUCT_CODE');
    });
  });

  describe('DELETE /api/products/:pid', () => {
    it('borra el producto', async () => {
      const p = await createProduct();
      const res = await api().delete(`/api/products/${p._id}`);
      expect(res.status).to.equal(200);
      expect(res.body.payload).to.include({ _id: p._id, code: p.code });
      expectError(await api().get(`/api/products/${p._id}`), 404, 'PRODUCT_NOT_FOUND');
    });

    it('404 PRODUCT_NOT_FOUND si no existe', async () => {
      expectError(await api().delete(`/api/products/${FAKE_ID}`), 404, 'PRODUCT_NOT_FOUND');
    });
  });
});
