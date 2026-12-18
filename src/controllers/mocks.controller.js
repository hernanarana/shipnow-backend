import { mocksService } from '../services/mocks.service.js';
import { sendSuccess } from '../utils/response.js';

export const mocksController = {
  users: async (req, res) => {
    const users = await mocksService.mockUsers(req.query.qty);
    return sendSuccess(res, users, 200, { count: users.length });
  },
  shipments: async (req, res) => {
    const shipments = await mocksService.mockShipments(req.query.qty);
    return sendSuccess(res, shipments, 200, { count: shipments.length });
  },
  generateData: async (req, res) => sendSuccess(res, await mocksService.generateData(req.body ?? {}), 201),
};
