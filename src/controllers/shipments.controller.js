import { shipmentService } from '../services/shipment.service.js';
import { sendPaginated, sendSuccess } from '../utils/response.js';

export const shipmentsController = {
  list: async (req, res) => sendPaginated(res, await shipmentService.list(req.query)),
  getById: async (req, res) => sendSuccess(res, await shipmentService.getById(req.params.sid)),
  track: async (req, res) => sendSuccess(res, await shipmentService.track(req.params.trackingNumber)),
  create: async (req, res) => sendSuccess(res, await shipmentService.create(req.body), 201),
  update: async (req, res) => sendSuccess(res, await shipmentService.update(req.params.sid, req.body)),
  changeStatus: async (req, res) => sendSuccess(res, await shipmentService.changeStatus(req.params.sid, req.body)),
  remove: async (req, res) => sendSuccess(res, await shipmentService.remove(req.params.sid)),
  uploadReceipt: async (req, res) => sendSuccess(res, await shipmentService.addReceipt(req.params.sid, req.file), 201),
};
