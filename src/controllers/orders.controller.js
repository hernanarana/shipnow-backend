import { orderService } from '../services/order.service.js';

export const ordersController = {
  list: async (req, res) => res.status(200).json({ status: 'success', ...(await orderService.list(req.query)) }),
  getById: async (req, res) => res.status(200).json({ status: 'success', payload: await orderService.getById(req.params.oid) }),
  create: async (req, res) => res.status(201).json({ status: 'success', payload: await orderService.create(req.body) }),
  changeStatus: async (req, res) =>
    res.status(200).json({ status: 'success', payload: await orderService.changeStatus(req.params.oid, req.body) }),
  update: async (req, res) => res.status(200).json({ status: 'success', payload: await orderService.update(req.params.oid, req.body) }),
  remove: async (req, res) => res.status(200).json({ status: 'success', payload: await orderService.remove(req.params.oid) }),
  tracking: async (req, res) => res.status(200).json({ status: 'success', payload: await orderService.tracking(req.params.code) }),
};
