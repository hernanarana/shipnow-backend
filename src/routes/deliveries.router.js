import { Router } from 'express';
import { deliveriesController } from '../controllers/deliveries.controller.js';
import { uploadDeliveryProof } from '../middlewares/upload.js';
import { validateObjectIdParam } from '../middlewares/validateObjectId.js';

const router = Router();
router.param('did', validateObjectIdParam);

router.get('/', deliveriesController.list);
router.post('/', deliveriesController.create);
router.get('/:did', deliveriesController.getById);
router.patch('/:did/complete', deliveriesController.complete);
router.patch('/:did/fail', deliveriesController.fail);
router.post('/:did/proofs', uploadDeliveryProof, deliveriesController.uploadProof);

export default router;
