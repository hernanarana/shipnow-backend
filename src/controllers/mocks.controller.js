import { mocksService } from '../services/mocks.service.js';

export const mocksController = {
  users: (req, res) => res.status(200).json(mocksService.mockUsers(req.query)),
  couriers: (req, res) => res.status(200).json(mocksService.mockCouriers(req.query)),
  orders: (req, res) => res.status(200).json(mocksService.mockOrders(req.query)),
  dataset: (req, res) => res.status(200).json(mocksService.mockDataset(req.query)),
  seed: async (req, res) => res.status(201).json(await mocksService.seed(req.query)),
};
