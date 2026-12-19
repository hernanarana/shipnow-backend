import { productService } from '../services/product.service.js';

export const productsController = {
  list: async (req, res) => {
    const result = await productService.list(req.query);
    res.status(200).json({ status: 'success', ...result });
  },
  getById: async (req, res) => {
    res.status(200).json({ status: 'success', payload: await productService.getById(req.params.pid) });
  },
  create: async (req, res) => {
    res.status(201).json({ status: 'success', payload: await productService.create(req.body) });
  },
  update: async (req, res) => {
    res.status(200).json({ status: 'success', payload: await productService.update(req.params.pid, req.body) });
  },
  remove: async (req, res) => {
    res.status(200).json({ status: 'success', payload: await productService.remove(req.params.pid) });
  },
};
