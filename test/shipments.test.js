import { expect } from 'chai';
import {
  api,
  clearDatabase,
  createShipment,
  createUser,
  expectError,
  fakeId,
  setStatus,
  shipmentPayload,
} from './helpers.js';

describe('Envíos /api/shipments y tracking', () => {
  let sender;

  beforeEach(async () => {
    await clearDatabase();
    sender = await createUser();
  });

  describe('Flujo principal: creación y actualización de un envío', () => {
    it('crea, consulta, edita, despacha y rastrea un envío', async () => {
      const created = await api().post('/api/shipments').send(shipmentPayload(sender._id)).expect(201);
      const shipment = created.body.payload;
      expect(shipment.trackingNumber).to.match(/^SN-\d{8}-[A-F0-9]{8}$/);
      expect(shipment.status).to.equal('pending');
      expect(shipment.cost).to.be.a('number').and.to.be.above(0);
      expect(shipment.statusHistory).to.have.length(1);
      expect(shipment).to.have.property('estimatedDeliveryDate');

      const fetched = await api().get(`/api/shipments/${shipment._id}`).expect(200);
      expect(fetched.body.payload.sender.email).to.equal(sender.email);

      // en pending se puede editar y recalcula el costo
      const updated = await api()
        .put(`/api/shipments/${shipment._id}`)
        .send({ package: { weightKg: 10, description: 'Libros y revistas' }, serviceType: 'standard' })
        .expect(200);
      expect(updated.body.payload.package.weightKg).to.equal(10);
      expect(updated.body.payload.serviceType).to.equal('standard');
      expect(updated.body.payload.cost).to.not.equal(shipment.cost);

      const transit = await api()
        .patch(`/api/shipments/${shipment._id}/status`)
        .send({ status: 'in_transit', note: 'Despachado', location: 'Córdoba' })
        .expect(200);
      expect(transit.body.payload.status).to.equal('in_transit');
      expect(transit.body.payload.statusHistory.map((h) => h.status)).to.deep.equal(['pending', 'in_transit']);

      // ya no se puede editar
      const blocked = await api().put(`/api/shipments/${shipment._id}`).send({ serviceType: 'express' });
      expectError(blocked, 409, 'INVALID_STATE');

      const tracking = await api().get(`/api/tracking/${shipment.trackingNumber}`).expect(200);
      expect(tracking.body.payload.status).to.equal('in_transit');
      expect(tracking.body.payload.statusHistory).to.have.length(2);
      expect(tracking.body.payload).to.not.have.any.keys('sender', 'cost', 'receipts');
      expect(tracking.body.payload.recipient).to.not.have.property('name');
    });

    it('completa el ciclo hasta delivered y registra deliveredAt', async () => {
      const shipment = await createShipment(sender._id);
      await setStatus(shipment._id, 'in_transit');
      await setStatus(shipment._id, 'out_for_delivery');
      const res = await setStatus(shipment._id, 'delivered');
      expect(res.body.payload.status).to.equal('delivered');
      expect(res.body.payload).to.have.property('deliveredAt');
    });
  });

  describe('Validaciones y errores', () => {
    it('rechaza un envío con datos inválidos', async () => {
      const res = await api()
        .post('/api/shipments')
        .send({ sender: 'x', recipient: {}, package: { weightKg: -1 }, serviceType: 'teletransporte' });
      expectError(res, 400, 'VALIDATION_ERROR');
      const fields = res.body.error.details.map((d) => d.field);
      expect(fields).to.include.members(['sender', 'recipient.name', 'origin', 'package.weightKg', 'serviceType']);
    });

    it('rechaza un peso fuera de rango', async () => {
      const res = await api().post('/api/shipments').send(shipmentPayload(sender._id, { package: { weightKg: 500 } }));
      expectError(res, 400, 'VALIDATION_ERROR');
    });

    it('devuelve 404 si el remitente no existe', async () => {
      expectError(await api().post('/api/shipments').send(shipmentPayload(fakeId())), 404, 'NOT_FOUND');
    });

    it('devuelve 404 para un envío o tracking inexistente', async () => {
      expectError(await api().get(`/api/shipments/${fakeId()}`), 404, 'NOT_FOUND');
      expectError(await api().get('/api/tracking/SN-00000000-AAAAAAAA'), 404, 'NOT_FOUND');
    });

    it('rechaza un estado inexistente', async () => {
      const shipment = await createShipment(sender._id);
      expectError(await api().patch(`/api/shipments/${shipment._id}/status`).send({ status: 'perdido' }), 400, 'VALIDATION_ERROR');
    });

    it('rechaza una transición de estado no permitida', async () => {
      const shipment = await createShipment(sender._id);
      const res = await api().patch(`/api/shipments/${shipment._id}/status`).send({ status: 'delivered' });
      expectError(res, 409, 'INVALID_STATE');
      expect(res.body.error.details.allowed).to.have.members(['in_transit', 'cancelled']);
    });

    it('no permite cambiar el estado de un envío finalizado', async () => {
      const shipment = await createShipment(sender._id);
      await setStatus(shipment._id, 'cancelled');
      expectError(await api().patch(`/api/shipments/${shipment._id}/status`).send({ status: 'in_transit' }), 409, 'INVALID_STATE');
    });
  });

  describe('GET /api/shipments', () => {
    it('lista paginado, filtra por estado y no incluye historial ni comprobantes', async () => {
      const a = await createShipment(sender._id);
      await createShipment(sender._id);
      await setStatus(a._id, 'in_transit');

      const all = await api().get('/api/shipments').expect(200);
      expect(all.body.pagination.totalDocs).to.equal(2);
      expect(all.body.payload[0]).to.not.have.any.keys('statusHistory', 'receipts');

      const filtered = await api().get('/api/shipments?status=in_transit').expect(200);
      expect(filtered.body.payload).to.have.length(1);
      expect(filtered.body.payload[0]._id).to.equal(a._id);
    });

    it('rechaza un filtro de estado inválido', async () => {
      expectError(await api().get('/api/shipments?status=foo'), 400, 'VALIDATION_ERROR');
    });
  });

  describe('DELETE /api/shipments/:sid', () => {
    it('elimina un envío pendiente', async () => {
      const shipment = await createShipment(sender._id);
      await api().delete(`/api/shipments/${shipment._id}`).expect(200);
      expectError(await api().get(`/api/shipments/${shipment._id}`), 404, 'NOT_FOUND');
    });

    it('no permite eliminar un envío en tránsito', async () => {
      const shipment = await createShipment(sender._id);
      await setStatus(shipment._id, 'in_transit');
      expectError(await api().delete(`/api/shipments/${shipment._id}`), 409, 'INVALID_STATE');
    });
  });
});
