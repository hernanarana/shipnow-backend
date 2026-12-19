import { Router } from 'express';
import { mocksController } from '../controllers/mocks.controller.js';

const router = Router();

router.get('/users', mocksController.users);
router.get('/couriers', mocksController.couriers);
router.get('/orders', mocksController.orders);
router.get('/dataset', mocksController.dataset);
router.post('/seed', mocksController.seed);

export default router;
