import express from 'express';
import {
  cancelOrderByCustomer,
  createCodOrder,
  getMyOrders,
  getOrderById,
  getStoreOrders,
  updateStoreOrderStatus,
} from '../controllers/orderController.js';
import { authorize, protect } from '../middleware/authMiddleware.js';

const router = express.Router();

router.use(protect);

router.post('/', authorize('CUSTOMER'), createCodOrder);
router.get('/mine', authorize('CUSTOMER'), getMyOrders);
router.get('/store/mine', authorize('STORE'), getStoreOrders);
router.get('/:id', getOrderById);
router.patch('/:id/cancel', authorize('CUSTOMER'), cancelOrderByCustomer);
router.patch('/:id/store-status', authorize('STORE'), updateStoreOrderStatus);

export default router;
