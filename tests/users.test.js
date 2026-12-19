import { expect } from 'chai';
import { api, clearDatabase, createUser, expectError, expectPaginated, FAKE_ID } from './helpers.js';

describe('Users - /api/users', () => {
  beforeEach(clearDatabase);

  describe('GET /api/users', () => {
    it('devuelve el listado paginado con los usuarios y sin contraseñas', async () => {
      await createUser();
      await createUser({ role: 'courier' });
      const res = await api().get('/api/users');
      expectPaginated(res);
      expect(res.body.total).to.equal(2);
      expect(res.body.docs).to.have.length(2);
      for (const user of res.body.docs) {
        expect(user).to.include.keys('_id', 'first_name', 'last_name', 'email', 'role', 'active');
        expect(user).to.not.have.property('password');
      }
    });

    it('filtra por rol', async () => {
      await createUser();
      await createUser({ role: 'courier' });
      const res = await api().get('/api/users?role=courier');
      expectPaginated(res);
      expect(res.body.docs).to.have.length(1);
      expect(res.body.docs[0].role).to.equal('courier');
    });

    it('respeta page y limit', async () => {
      await Promise.all([createUser(), createUser(), createUser()]);
      const res = await api().get('/api/users?page=2&limit=2');
      expectPaginated(res);
      expect(res.body).to.include({ page: 2, limit: 2, total: 3, totalPages: 2 });
      expect(res.body.docs).to.have.length(1);
    });

    it('400 VALIDATION_ERROR con un rol inexistente', async () => {
      expectError(await api().get('/api/users?role=jefe'), 400, 'VALIDATION_ERROR');
    });

    it('400 INVALID_PAGINATION con page inválido', async () => {
      expectError(await api().get('/api/users?page=0'), 400, 'INVALID_PAGINATION');
    });
  });

  describe('POST /api/users', () => {
    it('crea un usuario con rol user por defecto', async () => {
      const res = await api()
        .post('/api/users')
        .send({ first_name: 'Luis', last_name: 'Gómez', email: 'luis@test.com', password: 'secreta123' });
      expect(res.status).to.equal(201);
      expect(res.body.status).to.equal('success');
      expect(res.body.payload).to.include({ first_name: 'Luis', email: 'luis@test.com', role: 'user', active: true });
      expect(res.body.payload).to.not.have.property('password');
    });

    it('400 VALIDATION_ERROR con datos incompletos, indicando los campos', async () => {
      const res = await api().post('/api/users').send({ email: 'no-es-email' });
      expectError(res, 400, 'VALIDATION_ERROR');
      expect(res.body.error.details).to.be.an('array').that.is.not.empty;
    });

    it('400 INVALID_JSON con un body mal formado', async () => {
      const res = await api().post('/api/users').set('Content-Type', 'application/json').send('{"email":');
      expectError(res, 400, 'INVALID_JSON');
    });

    it('409 DUPLICATE_EMAIL si el email ya existe', async () => {
      const user = await createUser();
      const res = await api()
        .post('/api/users')
        .send({ first_name: 'Otra', last_name: 'Persona', email: user.email, password: 'secreta123' });
      expectError(res, 409, 'DUPLICATE_EMAIL');
    });
  });

  describe('GET /api/users/:uid', () => {
    it('devuelve el usuario', async () => {
      const user = await createUser();
      const res = await api().get(`/api/users/${user._id}`);
      expect(res.status).to.equal(200);
      expect(res.body.payload).to.include({ _id: user._id, email: user.email });
    });

    it('404 USER_NOT_FOUND si no existe', async () => {
      expectError(await api().get(`/api/users/${FAKE_ID}`), 404, 'USER_NOT_FOUND');
    });

    it('400 INVALID_ID con un id mal formado', async () => {
      expectError(await api().get('/api/users/123'), 400, 'INVALID_ID');
    });
  });

  describe('PUT /api/users/:uid', () => {
    it('actualiza los campos enviados', async () => {
      const user = await createUser();
      const res = await api().put(`/api/users/${user._id}`).send({ first_name: 'Lucía', role: 'admin' });
      expect(res.status).to.equal(200);
      expect(res.body.payload).to.include({ first_name: 'Lucía', role: 'admin' });
    });

    it('400 VALIDATION_ERROR sin campos editables', async () => {
      const user = await createUser();
      expectError(await api().put(`/api/users/${user._id}`).send({ foo: 1 }), 400, 'VALIDATION_ERROR');
    });

    it('404 USER_NOT_FOUND si no existe', async () => {
      expectError(await api().put(`/api/users/${FAKE_ID}`).send({ first_name: 'X' }), 404, 'USER_NOT_FOUND');
    });

    it('409 DUPLICATE_EMAIL si el email es de otro usuario', async () => {
      const [a, b] = await Promise.all([createUser(), createUser()]);
      expectError(await api().put(`/api/users/${a._id}`).send({ email: b.email }), 409, 'DUPLICATE_EMAIL');
    });
  });

  describe('DELETE /api/users/:uid', () => {
    it('da de baja al usuario y deja de aparecer', async () => {
      const user = await createUser();
      const res = await api().delete(`/api/users/${user._id}`);
      expect(res.status).to.equal(200);
      expect(res.body.payload).to.include({ _id: user._id, active: false });
      expectError(await api().get(`/api/users/${user._id}`), 404, 'USER_NOT_FOUND');
    });

    it('404 USER_NOT_FOUND si no existe', async () => {
      expectError(await api().delete(`/api/users/${FAKE_ID}`), 404, 'USER_NOT_FOUND');
    });
  });
});
