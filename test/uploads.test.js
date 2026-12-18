import fs from 'node:fs';
import path from 'node:path';
import { expect } from 'chai';
import { env } from '../src/config/env.js';
import { api, clearDatabase, createShipment, createUser, expectError, fakeId, files, setStatus } from './helpers.js';

const countFiles = (subdir) => {
  const dir = path.resolve(env.UPLOAD_DIR, subdir);
  return fs.existsSync(dir) ? fs.readdirSync(dir).length : 0;
};

describe('Carga de archivos (Multer)', () => {
  let user;

  beforeEach(async () => {
    await clearDatabase();
    user = await createUser();
  });

  it('los tests usan una carpeta temporal, no uploads/ del proyecto', () => {
    expect(path.resolve(env.UPLOAD_DIR)).to.not.equal(path.resolve('uploads'));
  });

  describe('POST /api/users/:uid/documents', () => {
    it('guarda los documentos y sus metadatos en la base', async () => {
      const res = await api()
        .post(`/api/users/${user._id}/documents`)
        .attach('documents', ...files.pdf())
        .attach('documents', ...files.png())
        .expect(201);

      expect(res.body.payload).to.have.length(2);
      const [doc] = res.body.payload;
      expect(doc).to.include({ category: 'document', originalName: 'documento.pdf', mimeType: 'application/pdf' });
      expect(doc.size).to.be.above(0);
      expect(fs.existsSync(path.resolve(env.UPLOAD_DIR, doc.path))).to.equal(true);

      const stored = await api().get(`/api/users/${user._id}`).expect(200);
      expect(stored.body.payload.documents).to.have.length(2);
    });

    it('devuelve FILE_REQUIRED si no se adjunta nada', async () => {
      expectError(await api().post(`/api/users/${user._id}/documents`), 400, 'FILE_REQUIRED');
    });

    it('rechaza tipos de archivo no permitidos', async () => {
      const res = await api().post(`/api/users/${user._id}/documents`).attach('documents', ...files.txt());
      expectError(res, 415, 'INVALID_FILE_TYPE');
    });

    it('rechaza una extensión que no coincide con el tipo', async () => {
      const res = await api()
        .post(`/api/users/${user._id}/documents`)
        .attach('documents', Buffer.from('x'), { filename: 'virus.exe', contentType: 'application/pdf' });
      expectError(res, 415, 'INVALID_FILE_TYPE');
    });

    it('rechaza archivos que superan el tamaño máximo', async () => {
      const res = await api().post(`/api/users/${user._id}/documents`).attach('documents', ...files.big(env.MAX_FILE_SIZE_MB));
      expectError(res, 413, 'FILE_TOO_LARGE');
    });

    it('rechaza un campo de archivo inesperado', async () => {
      const res = await api().post(`/api/users/${user._id}/documents`).attach('otro', ...files.pdf());
      expectError(res, 400, 'VALIDATION_ERROR');
    });

    it('devuelve 404 si el usuario no existe y no deja el archivo en disco', async () => {
      const before = countFiles('documents');
      const res = await api().post(`/api/users/${fakeId()}/documents`).attach('documents', ...files.pdf());
      expectError(res, 404, 'NOT_FOUND');
      expect(countFiles('documents')).to.equal(before);
    });
  });

  describe('POST /api/shipments/:sid/receipts', () => {
    it('adjunta un comprobante al envío', async () => {
      const shipment = await createShipment(user._id);
      const res = await api().post(`/api/shipments/${shipment._id}/receipts`).attach('receipt', ...files.pdf()).expect(201);
      expect(res.body.payload).to.include({ category: 'receipt', mimeType: 'application/pdf' });

      const stored = await api().get(`/api/shipments/${shipment._id}`).expect(200);
      expect(stored.body.payload.receipts).to.have.length(1);
    });

    it('devuelve FILE_REQUIRED sin archivo', async () => {
      const shipment = await createShipment(user._id);
      expectError(await api().post(`/api/shipments/${shipment._id}/receipts`), 400, 'FILE_REQUIRED');
    });
  });

  describe('POST /api/deliveries/:did/proofs', () => {
    it('adjunta un comprobante de entrega', async () => {
      const courier = await createUser({ role: 'courier' });
      const shipment = await createShipment(user._id);
      await setStatus(shipment._id, 'in_transit');
      const { body } = await api()
        .post('/api/deliveries')
        .send({ shipmentId: shipment._id, courierId: courier._id, scheduledDate: new Date().toISOString() })
        .expect(201);

      const res = await api().post(`/api/deliveries/${body.payload._id}/proofs`).attach('proof', ...files.png()).expect(201);
      expect(res.body.payload).to.include({ category: 'proof', mimeType: 'image/png' });
    });
  });
});
