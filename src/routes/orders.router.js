import { Router } from 'express';
import { ordersController } from '../controllers/orders.controller.js';

const router = Router();

router.get('/', ordersController.list);
router.get('/:oid', ordersController.getById);

export default router;
