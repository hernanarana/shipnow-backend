import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// base de test aparte (MONGO_URI_TEST o mongo en memoria) y uploads en una carpeta temporal
process.env.NODE_ENV = 'test';
process.env.ENABLE_INTERNAL_ENDPOINTS = 'true';
process.env.INTERNAL_API_KEY = '';
const tmpUploads = fs.mkdtempSync(path.join(os.tmpdir(), 'shipnow-test-uploads-'));
process.env.UPLOAD_DIR = tmpUploads;

let memoryServer;
let mongooseRef;

export const mochaHooks = {
  async beforeAll() {
    this.timeout(120_000);
    const { env } = await import('../src/config/env.js');
    const { connectDB } = await import('../src/config/db.js');
    mongooseRef = (await import('mongoose')).default;

    let uri = env.MONGO_URI_TEST;
    if (uri) {
      const dbName = new URL(uri).pathname.replace('/', '');
      if (uri === env.MONGO_URI || !/test/i.test(dbName)) {
        throw new Error(
          'MONGO_URI_TEST debe apuntar a una base distinta de MONGO_URI y su nombre debe contener "test" ' +
            '(los tests borran la base al terminar).',
        );
      }
    } else {
      const { MongoMemoryServer } = await import('mongodb-memory-server');
      memoryServer = await MongoMemoryServer.create();
      uri = memoryServer.getUri('shipnow_test');
    }

    await connectDB(uri);
    await Promise.all(Object.values(mongooseRef.models).map((model) => model.syncIndexes()));
  },

  async afterAll() {
    if (mongooseRef?.connection.readyState === 1) {
      await mongooseRef.connection.dropDatabase();
      await mongooseRef.disconnect();
    }
    if (memoryServer) await memoryServer.stop();
    fs.rmSync(tmpUploads, { recursive: true, force: true });
  },
};
