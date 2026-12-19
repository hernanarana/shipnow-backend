import { Router } from 'express';
import { ordersController } from '../controllers/orders.controller.js';

const router = Router();

router.get('/', ordersController.list);
router.post('/', ordersController.create);
router.get('/:oid', ordersController.getById);
router.patch('/:oid/status', ordersController.changeStatus);

export default router;
