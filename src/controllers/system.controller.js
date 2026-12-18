import { systemService } from '../services/system.service.js';
import { sendSuccess } from '../utils/response.js';

export const systemController = {
  health: (_req, res) => {
    const { healthy, report } = systemService.health();
    return sendSuccess(res, report, healthy ? 200 : 503);
  },
  loggerTest: (_req, res) => sendSuccess(res, systemService.loggerTest()),
};
