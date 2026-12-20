import { healthService } from '../services/health.service.js';

export const healthController = {
  // 200 si todo anda, 503 si la base no responde (sirve para el healthcheck de Docker)
  check: (_req, res) => {
    const { healthy, report } = healthService.check();
    res.status(healthy ? 200 : 503).json(report);
  },
};
