import { mocksService } from '../services/mocks.service.js';

export const mocksController = {
  users: (req, res) => res.status(200).json(mocksService.mockUsers(req.query)),
  couriers: (req, res) => res.status(200).json(mocksService.mockCouriers(req.query)),
  orders: (req, res) => res.status(200).json(mocksService.mockOrders(req.query)),
  dataset: (req, res) => res.status(200).json(mocksService.mockDataset(req.query)),
  // type y qty pueden venir por query (?type=users&qty=10) o en el body ({ "type": "users", "qty": 10 })
  seed: async (req, res) => res.status(201).json(await mocksService.seed({ ...req.query, ...(req.body ?? {}) })),
};
