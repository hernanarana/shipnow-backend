import { Router } from 'express';
import { shipmentsController } from '../controllers/shipments.controller.js';
import { uploadShipmentReceipt } from '../middlewares/upload.js';
import { validateObjectIdParam } from '../middlewares/validateObjectId.js';

const router = Router();
router.param('sid', validateObjectIdParam);

router.get('/', shipmentsController.list);
router.post('/', shipmentsController.create);
router.get('/:sid', shipmentsController.getById);
router.put('/:sid', shipmentsController.update);
router.patch('/:sid/status', shipmentsController.changeStatus);
router.delete('/:sid', shipmentsController.remove);
router.post('/:sid/receipts', uploadShipmentReceipt, shipmentsController.uploadReceipt);

export default router;
