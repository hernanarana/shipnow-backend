import { Router } from 'express';
import { ordersController } from '../controllers/orders.controller.js';

const router = Router();

router.get('/', ordersController.list);
router.post('/', ordersController.create);
// va antes de /:oid para que "tracking" no se tome como id
router.get('/tracking/:code', ordersController.tracking);
router.get('/:oid', ordersController.getById);
router.put('/:oid', ordersController.update);
router.delete('/:oid', ordersController.remove);
router.patch('/:oid/status', ordersController.changeStatus);

export default router;
