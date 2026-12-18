import { Router } from 'express';
import { shipmentsController } from '../controllers/shipments.controller.js';
import { systemController } from '../controllers/system.controller.js';
import { internalOnly } from '../middlewares/internalOnly.js';
import deliveriesRouter from './deliveries.router.js';
import mocksRouter from './mocks.router.js';
import shipmentsRouter from './shipments.router.js';
import usersRouter from './users.router.js';

const router = Router();

router.get('/health', systemController.health);
router.get('/tracking/:trackingNumber', shipmentsController.track);

router.use('/users', usersRouter);
router.use('/shipments', shipmentsRouter);
router.use('/deliveries', deliveriesRouter);

router.use('/mocks', internalOnly, mocksRouter);
router.get('/loggerTest', internalOnly, systemController.loggerTest);

export default router;
