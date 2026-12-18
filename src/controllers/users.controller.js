import { userService } from '../services/user.service.js';
import { sendPaginated, sendSuccess } from '../utils/response.js';

// express 5 ya manda los errores async al errorHandler, no hace falta try/catch
export const usersController = {
  list: async (req, res) => sendPaginated(res, await userService.list(req.query)),
  getById: async (req, res) => sendSuccess(res, await userService.getById(req.params.uid)),
  create: async (req, res) => sendSuccess(res, await userService.create(req.body), 201),
  update: async (req, res) => sendSuccess(res, await userService.update(req.params.uid, req.body)),
  remove: async (req, res) => sendSuccess(res, await userService.remove(req.params.uid)),
  uploadDocuments: async (req, res) =>
    sendSuccess(res, await userService.addDocuments(req.params.uid, req.files ?? []), 201),
};
