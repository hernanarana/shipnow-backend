import { expect } from 'chai';
import { api, clearDatabase, createShipment, createUser, expectError, fakeId, userPayload } from './helpers.js';

describe('Usuarios /api/users', () => {
  beforeEach(clearDatabase);

  describe('POST /api/users', () => {
    it('crea un usuario y no devuelve la contraseña', async () => {
      const payload = userPayload({ role: 'courier' });
      const res = await api().post('/api/users').send(payload).expect(201);
      expect(res.body.status).to.equal('success');
      expect(res.body.payload).to.include({ email: payload.email, role: 'courier' });
      expect(res.body.payload).to.not.have.property('password');
    });

    it('rechaza datos inválidos con el detalle de cada campo', async () => {
      const res = await api().post('/api/users').send({ email: 'no-es-email', password: '123' });
      expectError(res, 400, 'VALIDATION_ERROR');
      const fields = res.body.error.details.map((d) => d.field);
      expect(fields).to.include.members(['first_name', 'last_name', 'email', 'password']);
    });

    it('rechaza un rol inexistente', async () => {
      expectError(await api().post('/api/users').send(userPayload({ role: 'superhero' })), 400, 'VALIDATION_ERROR');
    });

    it('devuelve 409 si el email ya existe', async () => {
      const user = await createUser();
      expectError(await api().post('/api/users').send(userPayload({ email: user.email })), 409, 'CONFLICT');
    });
  });

  describe('GET /api/users', () => {
    it('lista usuarios paginados y recorta el limit al máximo permitido', async () => {
      await Promise.all([createUser(), createUser(), createUser()]);
      const res = await api().get('/api/users?limit=2').expect(200);
      expect(res.body.payload).to.have.length(2);
      expect(res.body.pagination).to.include({ totalDocs: 3, totalPages: 2, hasNextPage: true });

      const big = await api().get('/api/users?limit=100000').expect(200);
      expect(big.body.pagination.limit).to.be.at.most(50);
    });

    it('filtra por rol', async () => {
      await Promise.all([createUser({ role: 'courier' }), createUser()]);
      const res = await api().get('/api/users?role=courier').expect(200);
      expect(res.body.payload).to.have.length(1);
      expect(res.body.payload[0].role).to.equal('courier');
    });

    it('rechaza paginación inválida', async () => {
      expectError(await api().get('/api/users?page=0'), 400, 'VALIDATION_ERROR');
    });
  });

  describe('GET /api/users/:uid', () => {
    it('obtiene un usuario por id', async () => {
      const user = await createUser();
      const res = await api().get(`/api/users/${user._id}`).expect(200);
      expect(res.body.payload.email).to.equal(user.email);
    });

    it('devuelve 404 si no existe', async () => {
      expectError(await api().get(`/api/users/${fakeId()}`), 404, 'NOT_FOUND');
    });

    it('devuelve 400 si el id no es válido', async () => {
      expectError(await api().get('/api/users/abc'), 400, 'VALIDATION_ERROR');
    });
  });

  describe('PUT /api/users/:uid', () => {
    it('actualiza campos permitidos', async () => {
      const user = await createUser();
      const res = await api().put(`/api/users/${user._id}`).send({ first_name: 'Lucía', phone: '123' }).expect(200);
      expect(res.body.payload).to.include({ first_name: 'Lucía', phone: '123' });
      expect(res.body.payload).to.not.have.property('password');
    });

    it('rechaza un body sin campos actualizables', async () => {
      const user = await createUser();
      expectError(await api().put(`/api/users/${user._id}`).send({ foo: 'bar' }), 400, 'VALIDATION_ERROR');
    });

    it('devuelve 409 si el nuevo email ya está en uso', async () => {
      const [a, b] = await Promise.all([createUser(), createUser()]);
      expectError(await api().put(`/api/users/${a._id}`).send({ email: b.email }), 409, 'CONFLICT');
    });

    it('devuelve 404 si no existe', async () => {
      expectError(await api().put(`/api/users/${fakeId()}`).send({ first_name: 'X' }), 404, 'NOT_FOUND');
    });
  });

  describe('DELETE /api/users/:uid', () => {
    it('elimina un usuario sin envíos activos', async () => {
      const user = await createUser();
      await api().delete(`/api/users/${user._id}`).expect(200);
      expectError(await api().get(`/api/users/${user._id}`), 404, 'NOT_FOUND');
    });

    it('no permite eliminar un usuario con envíos activos (estado inválido)', async () => {
      const user = await createUser();
      await createShipment(user._id);
      expectError(await api().delete(`/api/users/${user._id}`), 409, 'INVALID_STATE');
    });
  });
});
