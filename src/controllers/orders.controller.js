import { orderService } from '../services/order.service.js';

export const ordersController = {
  list: async (req, res) => res.status(200).json({ status: 'success', ...(await orderService.list(req.query)) }),
  getById: async (req, res) => res.status(200).json({ status: 'success', payload: await orderService.getById(req.params.oid) }),
  deliveries: async (req, res) =>
    res.status(200).json({ status: 'success', ...(await orderService.listDeliveries(req.query)) }),
};
