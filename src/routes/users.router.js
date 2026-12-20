import { Router } from 'express';
import { uploadSingleFile } from '../config/multer.js';
import { usersController } from '../controllers/users.controller.js';

const router = Router();

router.get('/', usersController.list);
router.get('/:uid', usersController.getById);
router.post('/', usersController.create);
router.put('/:uid', usersController.update);
router.delete('/:uid', usersController.remove);
router.get('/:uid/documents', usersController.listDocuments);
router.post('/:uid/documents', uploadSingleFile, usersController.addDocument);

export default router;
