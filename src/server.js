import { config } from './config/env.config.js';
import { connectDB } from './config/db.js';
import app from './app.js';

try {
  await connectDB();
  app.listen(config.port, () => console.log(`ShipNow escuchando en http://localhost:${config.port} [${config.nodeEnv}]`));
} catch (err) {
  console.error(`No se pudo iniciar la app: ${err.message}`);
  process.exit(1);
}
