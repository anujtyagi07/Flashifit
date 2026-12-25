import express from 'express';
import {
  checkPincode,
  getMyStore,
  getNearbyStores,
  registerStore,
} from '../controllers/storeController.js';
import { authorize, protect } from '../middleware/authMiddleware.js';

const router = express.Router();

// Public Delhi NCR discovery routes
router.get('/pincode/:pincode', checkPincode);
router.get('/nearby', getNearbyStores);

// Store-owner routes
router.post('/register', protect, authorize('STORE'), registerStore);
router.get('/me', protect, authorize('STORE'), getMyStore);

export default router;
