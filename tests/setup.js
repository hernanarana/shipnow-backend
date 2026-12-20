import fs from 'node:fs';
import path from 'node:path';
import mongoose from 'mongoose';
import { config } from '../src/config/env.config.js';

// hooks globales: conectan a una base de test antes de todo y la borran al final
let memoryServer;

export const mochaHooks = {
  async beforeAll() {
    this.timeout(120000);
    if (!config.isTest) throw new Error('Los tests tienen que correr con NODE_ENV=test (usá npm test)');
    if (path.resolve(config.uploadDir) === path.resolve('uploads')) {
      throw new Error('En los tests UPLOAD_DIR tiene que ser otra carpeta (se borra al terminar)');
    }

    let uri = config.mongodbUri;
    if (uri) {
      const dbName = new URL(uri).pathname.replace('/', '');
      if (!/test/i.test(dbName)) {
        throw new Error(`La base de tests tiene que tener "test" en el nombre (llegó "${dbName}"): se borra al terminar`);
      }
    } else {
      // sin MONGODB_URI en .env.test: mongo en memoria, no hace falta instalar nada
      const { MongoMemoryServer } = await import('mongodb-memory-server');
      memoryServer = await MongoMemoryServer.create();
      uri = memoryServer.getUri('shipnow_test');
    }

    globalThis.TEST_MONGO_URI = uri;
    await mongoose.connect(uri);
    await Promise.all(Object.values(mongoose.models).map((m) => m.syncIndexes()));
  },

  async afterAll() {
    if (mongoose.connection.readyState === 1) {
      await mongoose.connection.dropDatabase();
      await mongoose.disconnect();
    }
    if (memoryServer) await memoryServer.stop();
    // borra los archivos que subieron los tests
    fs.rmSync(path.resolve(config.uploadDir), { recursive: true, force: true });
  },
};
