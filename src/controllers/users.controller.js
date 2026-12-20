import { userService } from '../services/user.service.js';

export const usersController = {
  list: async (req, res) => {
    const result = await userService.list(req.query);
    res.status(200).json({ status: 'success', ...result });
  },
  getById: async (req, res) => {
    res.status(200).json({ status: 'success', payload: await userService.getById(req.params.uid) });
  },
  create: async (req, res) => {
    res.status(201).json({ status: 'success', payload: await userService.create(req.body) });
  },
  update: async (req, res) => {
    res.status(200).json({ status: 'success', payload: await userService.update(req.params.uid, req.body) });
  },
  addDocument: async (req, res) =>
    res.status(201).json({ status: 'success', payload: await userService.addDocument(req.params.uid, req.file, req.body) }),
  listDocuments: async (req, res) =>
    res.status(200).json({ status: 'success', payload: await userService.listDocuments(req.params.uid) }),
  remove: async (req, res) => {
    res.status(200).json({ status: 'success', payload: await userService.remove(req.params.uid) });
  },
};
