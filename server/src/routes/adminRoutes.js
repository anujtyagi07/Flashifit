import express from 'express';
import {
  cancelOrderByAdmin,
  getAdminStats,
  listAllOrders,
  listRiders,
  listStores,
  listUsers,
  toggleUserBlock,
  updateRiderStatus,
  updateStoreStatus,
} from '../controllers/adminController.js';
import { authorize, protect } from '../middleware/authMiddleware.js';

const router = express.Router();

// All admin routes require authenticated ADMIN role
router.use(protect, authorize('ADMIN'));

router.get('/stats', getAdminStats);
router.get('/users', listUsers);
router.patch('/users/:id/block', toggleUserBlock);
router.get('/orders', listAllOrders);
router.patch('/orders/:id/cancel', cancelOrderByAdmin);
router.get('/stores', listStores);
router.patch('/stores/:id/status', updateStoreStatus);
router.get('/riders', listRiders);
router.patch('/riders/:id/status', updateRiderStatus);

export default router;
