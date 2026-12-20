import { Router } from 'express';
import { uploadSingleFile } from '../config/multer.js';
import { deliveriesController } from '../controllers/deliveries.controller.js';

const router = Router();

router.get('/', deliveriesController.list);
router.get('/:did', deliveriesController.getById);
router.post('/:did/receipts', uploadSingleFile, deliveriesController.addReceipt);

export default router;
