import { Router } from 'express';
import { usersController } from '../controllers/users.controller.js';
import { uploadUserDocuments } from '../middlewares/upload.js';
import { validateObjectIdParam } from '../middlewares/validateObjectId.js';

const router = Router();
router.param('uid', validateObjectIdParam);

router.get('/', usersController.list);
router.post('/', usersController.create);
router.get('/:uid', usersController.getById);
router.put('/:uid', usersController.update);
router.delete('/:uid', usersController.remove);
router.post('/:uid/documents', uploadUserDocuments, usersController.uploadDocuments);

export default router;
