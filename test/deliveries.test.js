import { expect } from 'chai';
import { api, clearDatabase, createShipment, createUser, expectError, fakeId, setStatus } from './helpers.js';

describe('Entregas /api/deliveries', () => {
  let sender;
  let courier;
  let shipment;

  const schedule = (overrides = {}) =>
    api()
      .post('/api/deliveries')
      .send({
        shipmentId: shipment._id,
        courierId: courier._id,
        scheduledDate: new Date(Date.now() + 86_400_000).toISOString(),
        ...overrides,
      });

  beforeEach(async () => {
    await clearDatabase();
    [sender, courier] = await Promise.all([createUser(), createUser({ role: 'courier' })]);
    shipment = await createShipment(sender._id);
  });

  it('no permite programar una entrega si el envío no está en tránsito', async () => {
    expectError(await schedule(), 409, 'INVALID_STATE');
  });

  it('exige que el usuario asignado sea repartidor', async () => {
    await setStatus(shipment._id, 'in_transit');
    expectError(await schedule({ courierId: sender._id }), 400, 'VALIDATION_ERROR');
  });

  it('valida los datos de entrada', async () => {
    expectError(await schedule({ shipmentId: 'x', scheduledDate: 'mañana' }), 400, 'VALIDATION_ERROR');
    expectError(await schedule({ shipmentId: fakeId() }), 404, 'NOT_FOUND');
  });

  it('programa y completa una entrega: el envío termina en delivered', async () => {
    await setStatus(shipment._id, 'in_transit');
    const created = await schedule().expect(201);
    const delivery = created.body.payload;
    expect(delivery.status).to.equal('scheduled');

    let current = await api().get(`/api/shipments/${shipment._id}`).expect(200);
    expect(current.body.payload.status).to.equal('out_for_delivery');

    expectError(await schedule(), 409, 'INVALID_STATE');

    expectError(await api().patch(`/api/deliveries/${delivery._id}/complete`).send({}), 400, 'VALIDATION_ERROR');

    const done = await api().patch(`/api/deliveries/${delivery._id}/complete`).send({ receivedBy: 'Juan Pérez' }).expect(200);
    expect(done.body.payload).to.include({ status: 'completed', receivedBy: 'Juan Pérez' });

    current = await api().get(`/api/shipments/${shipment._id}`).expect(200);
    expect(current.body.payload.status).to.equal('delivered');

    expectError(await api().patch(`/api/deliveries/${delivery._id}/complete`).send({ receivedBy: 'X' }), 409, 'INVALID_STATE');
  });

  it('marca una entrega como fallida y el envío vuelve a in_transit', async () => {
    await setStatus(shipment._id, 'in_transit');
    const { body } = await schedule().expect(201);
    await api().patch(`/api/deliveries/${body.payload._id}/fail`).send({ reason: 'Destinatario ausente' }).expect(200);

    const current = await api().get(`/api/shipments/${shipment._id}`).expect(200);
    expect(current.body.payload.status).to.equal('in_transit');

    // Se puede reprogramar
    await schedule().expect(201);
  });

  it('lista y obtiene entregas', async () => {
    await setStatus(shipment._id, 'in_transit');
    const { body } = await schedule().expect(201);
    const list = await api().get(`/api/deliveries?courier=${courier._id}`).expect(200);
    expect(list.body.pagination.totalDocs).to.equal(1);
    const one = await api().get(`/api/deliveries/${body.payload._id}`).expect(200);
    expect(one.body.payload.shipment.trackingNumber).to.equal(shipment.trackingNumber);
    expectError(await api().get(`/api/deliveries/${fakeId()}`), 404, 'NOT_FOUND');
  });
});
