import { Router } from 'express';
import { mocksController } from '../controllers/mocks.controller.js';

const router = Router();

router.get('/users', mocksController.users);
router.get('/shipments', mocksController.shipments);
router.post('/generateData', mocksController.generateData);

export default router;
