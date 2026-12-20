import { deliveryService } from '../services/delivery.service.js';

export const deliveriesController = {
  list: async (req, res) => res.status(200).json({ status: 'success', ...(await deliveryService.list(req.query)) }),
  getById: async (req, res) => res.status(200).json({ status: 'success', payload: await deliveryService.getById(req.params.did) }),
  addReceipt: async (req, res) =>
    res.status(201).json({ status: 'success', payload: await deliveryService.addReceipt(req.params.did, req.file) }),
};
