import express from 'express';
import {
  createRazorpayOrder,
  failRazorpayPayment,
  verifyRazorpayPayment,
} from '../controllers/paymentController.js';
import { authorize, protect } from '../middleware/authMiddleware.js';

const router = express.Router();

router.use(protect, authorize('CUSTOMER'));

router.post('/razorpay/create-order', createRazorpayOrder);
router.post('/razorpay/verify', verifyRazorpayPayment);
router.post('/razorpay/fail', failRazorpayPayment);

export default router;
