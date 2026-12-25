import express from 'express';
import {
  acceptDeliveryOrder,
  getAvailableOrders,
  getMyDeliveries,
  getMyRider,
  registerRider,
  toggleAvailability,
  updateDeliveryStatus,
} from '../controllers/riderController.js';
import { authorize, protect } from '../middleware/authMiddleware.js';

const router = express.Router();

router.use(protect, authorize('RIDER'));

router.post('/register', registerRider);
router.get('/me', getMyRider);
router.patch('/availability', toggleAvailability);
router.get('/orders/available', getAvailableOrders);
router.get('/orders/mine', getMyDeliveries);
router.post('/orders/:id/accept', acceptDeliveryOrder);
router.patch('/orders/:id/status', updateDeliveryStatus);

export default router;
