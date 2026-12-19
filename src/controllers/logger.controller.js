import { loggerService } from '../services/logger.service.js';

export const loggerController = {
  test: (req, res) => res.status(200).json({ status: 'success', payload: loggerService.test() }),
};
