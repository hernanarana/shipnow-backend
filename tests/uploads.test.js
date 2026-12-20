import fs from 'node:fs';
import path from 'node:path';
import { expect } from 'chai';
import { config } from '../src/config/env.config.js';
import { api, clearDatabase, createOrder, createUser, expectError, FAKE_ID } from './helpers.js';

// archivos de prueba armados en memoria (no hace falta tenerlos en disco)
const pdf = () => [Buffer.from('%PDF-1.4\n% ShipNow test\n%%EOF'), { filename: 'dni-frente.pdf', contentType: 'application/pdf' }];
const png = () => [Buffer.from('89504e470d0a1a0a', 'hex'), { filename: 'firma.png', contentType: 'image/png' }];
const txt = () => [Buffer.from('no permitido'), { filename: 'notas.txt', contentType: 'text/plain' }];
const big = () => [Buffer.alloc(config.uploadMaxMb * 1024 * 1024 + 1), { filename: 'grande.pdf', contentType: 'application/pdf' }];

const root = path.resolve(config.uploadDir);
const filesIn = (folder) => {
  const dir = path.join(root, folder);
  return fs.existsSync(dir) ? fs.readdirSync(dir) : [];
};
const savedPath = (meta) => path.join(root, ...meta.path.split('/').slice(1));

const expectMetadata = (meta, { originalName, mimeType, documentType }) => {
  expect(meta).to.include({ originalName, mimeType, documentType });
  expect(meta.fileName).to.be.a('string').and.not.equal(originalName);
  expect(meta.size).to.be.a('number').and.be.above(0);
  expect(meta).to.include.keys('_id', 'path', 'uploadedAt');
};

describe('Carga de archivos (Multer)', () => {
  beforeEach(async () => {
    await clearDatabase();
    fs.rmSync(root, { recursive: true, force: true });
  });

  describe('POST /api/users/:uid/documents', () => {
    it('guarda el documento en su carpeta y los metadatos en el usuario', async () => {
      const user = await createUser();
      const res = await api().post(`/api/users/${user._id}/documents`).field('documentType', 'identification').attach('file', ...pdf());

      expect(res.status).to.equal(201);
      expect(res.body.status).to.equal('success');
      expect(res.body.payload._id).to.equal(user._id);
      expect(res.body.payload.documents).to.have.length(1);
      const doc = res.body.payload.documents[0];
      expectMetadata(doc, { originalName: 'dni-frente.pdf', mimeType: 'application/pdf', documentType: 'identification' });
      expect(doc.path).to.match(/\/user-documents\//);

      // el archivo existe en el servidor y no quedó nada en tmp
      expect(fs.existsSync(savedPath(doc))).to.equal(true);
      expect(filesIn('tmp')).to.have.length(0);

      // y se puede consultar después
      const list = await api().get(`/api/users/${user._id}/documents`);
      expect(list.status).to.equal(200);
      expect(list.body.payload).to.have.length(1);
      expect(list.body.payload[0].fileName).to.equal(doc.fileName);
    });

    it('la licencia de un repartidor va a la carpeta licenses', async () => {
      const courier = await createUser({ role: 'courier' });
      const res = await api().post(`/api/users/${courier._id}/documents`).field('documentType', 'driver_license').attach('file', ...png());
      expect(res.status).to.equal(201);
      expect(res.body.payload.documents[0].path).to.match(/\/licenses\//);
    });

    it('400 FILE_REQUIRED si falta el archivo', async () => {
      const user = await createUser();
      expectError(await api().post(`/api/users/${user._id}/documents`).field('documentType', 'identification'), 400, 'FILE_REQUIRED');
    });

    it('400 INVALID_DOCUMENT_TYPE con un tipo de documento inválido (y no deja el archivo)', async () => {
      const user = await createUser();
      const res = await api().post(`/api/users/${user._id}/documents`).field('documentType', 'pasaporte').attach('file', ...pdf());
      expectError(res, 400, 'INVALID_DOCUMENT_TYPE');
      expect(res.body.error.details.allowed).to.include('identification');
      expect(filesIn('tmp')).to.have.length(0);
    });

    it('400 INVALID_DOCUMENT_TYPE si no se manda el tipo de documento', async () => {
      const user = await createUser();
      expectError(await api().post(`/api/users/${user._id}/documents`).attach('file', ...pdf()), 400, 'INVALID_DOCUMENT_TYPE');
    });

    it('400 VALIDATION_ERROR si un usuario que no es repartidor sube una licencia', async () => {
      const user = await createUser();
      expectError(
        await api().post(`/api/users/${user._id}/documents`).field('documentType', 'driver_license').attach('file', ...pdf()),
        400,
        'VALIDATION_ERROR',
      );
    });

    it('400 UNEXPECTED_FILE_FIELD si el archivo viene en otro campo', async () => {
      const user = await createUser();
      expectError(
        await api().post(`/api/users/${user._id}/documents`).field('documentType', 'identification').attach('documento', ...pdf()),
        400,
        'UNEXPECTED_FILE_FIELD',
      );
    });

    it('415 INVALID_FILE_TYPE con un tipo de archivo no permitido', async () => {
      const user = await createUser();
      const res = await api().post(`/api/users/${user._id}/documents`).field('documentType', 'identification').attach('file', ...txt());
      expectError(res, 415, 'INVALID_FILE_TYPE');
      expect(res.body.error.details.allowed).to.include('application/pdf');
    });

    it('413 FILE_TOO_LARGE si supera el tamaño máximo', async () => {
      const user = await createUser();
      expectError(
        await api().post(`/api/users/${user._id}/documents`).field('documentType', 'identification').attach('file', ...big()),
        413,
        'FILE_TOO_LARGE',
      );
      expect(filesIn('tmp')).to.have.length(0);
    });

    it('404 USER_NOT_FOUND si el usuario no existe (y no deja el archivo)', async () => {
      const res = await api().post(`/api/users/${FAKE_ID}/documents`).field('documentType', 'identification').attach('file', ...pdf());
      expectError(res, 404, 'USER_NOT_FOUND');
      expect(filesIn('tmp')).to.have.length(0);
      expect(filesIn('user-documents')).to.have.length(0);
    });

    it('400 INVALID_ID con un id mal formado', async () => {
      expectError(await api().post('/api/users/123/documents').field('documentType', 'identification').attach('file', ...pdf()), 400, 'INVALID_ID');
    });

    it('GET documents: 404 USER_NOT_FOUND si el usuario no existe', async () => {
      expectError(await api().get(`/api/users/${FAKE_ID}/documents`), 404, 'USER_NOT_FOUND');
    });
  });

  describe('POST /api/deliveries/:did/receipts', () => {
    // pedido en camino: su entrega queda in_progress y ya acepta comprobantes
    const deliveryInProgress = async () => {
      const order = await createOrder();
      await api().patch(`/api/orders/${order._id}/status`).send({ status: 'preparing' }).expect(200);
      await api().patch(`/api/orders/${order._id}/status`).send({ status: 'in_transit' }).expect(200);
      const list = await api().get('/api/deliveries');
      return { order, delivery: list.body.docs[0] };
    };

    it('guarda el comprobante y lo asocia a la entrega', async () => {
      const { order, delivery } = await deliveryInProgress();
      const res = await api().post(`/api/deliveries/${delivery._id}/receipts`).attach('file', ...png());

      expect(res.status).to.equal(201);
      expect(res.body.payload._id).to.equal(delivery._id);
      expect(res.body.payload.order.code).to.equal(order.code);
      expect(res.body.payload.receipts).to.have.length(1);
      const receipt = res.body.payload.receipts[0];
      expectMetadata(receipt, { originalName: 'firma.png', mimeType: 'image/png', documentType: 'delivery_receipt' });
      expect(receipt.path).to.match(/\/delivery-receipts\//);
      expect(fs.existsSync(savedPath(receipt))).to.equal(true);

      const detail = await api().get(`/api/deliveries/${delivery._id}`);
      expect(detail.body.payload.receipts).to.have.length(1);
    });

    it('400 FILE_REQUIRED si falta el archivo', async () => {
      const { delivery } = await deliveryInProgress();
      expectError(await api().post(`/api/deliveries/${delivery._id}/receipts`), 400, 'FILE_REQUIRED');
    });

    it('404 DELIVERY_NOT_FOUND si la entrega no existe (y no deja el archivo)', async () => {
      const res = await api().post(`/api/deliveries/${FAKE_ID}/receipts`).attach('file', ...pdf());
      expectError(res, 404, 'DELIVERY_NOT_FOUND');
      expect(filesIn('tmp')).to.have.length(0);
    });

    it('409 INVALID_STATE si la entrega todavía no salió', async () => {
      await createOrder();
      const { body } = await api().get('/api/deliveries');
      const res = await api().post(`/api/deliveries/${body.docs[0]._id}/receipts`).attach('file', ...pdf());
      expectError(res, 409, 'INVALID_STATE');
      expect(res.body.error.details.currentStatus).to.equal('pending');
    });

    it('415 INVALID_FILE_TYPE con un tipo no permitido', async () => {
      const { delivery } = await deliveryInProgress();
      expectError(await api().post(`/api/deliveries/${delivery._id}/receipts`).attach('file', ...txt()), 415, 'INVALID_FILE_TYPE');
    });

    it('GET /api/deliveries/:did: 404 DELIVERY_NOT_FOUND si no existe', async () => {
      expectError(await api().get(`/api/deliveries/${FAKE_ID}`), 404, 'DELIVERY_NOT_FOUND');
    });
  });
});
