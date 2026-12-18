import { deliveryService } from '../services/delivery.service.js';
import { sendPaginated, sendSuccess } from '../utils/response.js';

export const deliveriesController = {
  list: async (req, res) => sendPaginated(res, await deliveryService.list(req.query)),
  getById: async (req, res) => sendSuccess(res, await deliveryService.getById(req.params.did)),
  create: async (req, res) => sendSuccess(res, await deliveryService.create(req.body), 201),
  complete: async (req, res) => sendSuccess(res, await deliveryService.complete(req.params.did, req.body)),
  fail: async (req, res) => sendSuccess(res, await deliveryService.fail(req.params.did, req.body)),
  uploadProof: async (req, res) => sendSuccess(res, await deliveryService.addProof(req.params.did, req.file), 201),
};
