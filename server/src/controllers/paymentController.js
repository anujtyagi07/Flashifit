import crypto from 'node:crypto';
import Razorpay from 'razorpay';
import Order from '../models/Order.js';
import asyncHandler from '../utils/asyncHandler.js';
import { prepareAndReserveOrder } from '../utils/orderBuilder.js';
import { releaseOrderStock } from '../utils/stockHelper.js';
import { getIO } from '../socket.js';

const getRazorpayClient = () => {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret) {
    return null;
  }
  return new Razorpay({ key_id: keyId, key_secret: keySecret });
};

/**
 * POST /api/payments/razorpay/create-order
 * Validates cart & reserves stock, creates a Razorpay order on the server
 * (never trusting frontend amounts), and stores a PENDING order in MongoDB.
 */
export const createRazorpayOrder = asyncHandler(async (req, res) => {
  const razorpay = getRazorpayClient();
  if (!razorpay) {
    res.status(503);
    throw new Error(
      'Razorpay is not configured. Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET to server/.env.'
    );
  }

  let prepared;
  try {
    prepared = await prepareAndReserveOrder(req.body);
  } catch (err) {
    res.status(err.statusCode || 400);
    throw err;
  }

  try {
    const amountPaise = prepared.totalAmount * 100;
    const rzpOrder = await razorpay.orders.create({
      amount: amountPaise,
      currency: 'INR',
      receipt: `ff_${Date.now()}`,
    });

    const order = await Order.create({
      customer: req.user._id,
      store: prepared.store._id,
      items: prepared.normalizedItems,
      deliveryAddress: prepared.formattedAddress,
      subtotal: prepared.subtotal,
      deliveryFee: prepared.deliveryFee,
      totalAmount: prepared.totalAmount,
      paymentMethod: 'RAZORPAY',
      paymentStatus: 'PENDING',
      razorpayOrderId: rzpOrder.id,
      status: 'PLACED',
      statusHistory: [{ status: 'PLACED', note: 'Awaiting Razorpay payment verification' }],
    });

    res.status(201).json({
      order,
      razorpayOrderId: rzpOrder.id,
      amount: amountPaise,
      currency: 'INR',
      keyId: process.env.RAZORPAY_KEY_ID,
    });
  } catch (err) {
    await releaseOrderStock(prepared.normalizedItems);
    throw err;
  }
});

/**
 * POST /api/payments/razorpay/verify
 * Verifies the HMAC-SHA256 payment signature on the server.
 * If invalid, marks the order FAILED/CANCELLED and releases reserved stock.
 */
export const verifyRazorpayPayment = asyncHandler(async (req, res) => {
  const { orderId, razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;

  if (!orderId || !razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
    res.status(400);
    throw new Error('Missing Razorpay verification parameters');
  }

  const secret = process.env.RAZORPAY_KEY_SECRET;
  if (!secret) {
    res.status(503);
    throw new Error('RAZORPAY_KEY_SECRET is not configured');
  }

  const order = await Order.findById(orderId);
  if (!order) {
    res.status(404);
    throw new Error('Order not found');
  }

  if (!order.customer.equals(req.user._id)) {
    res.status(403);
    throw new Error('Access denied to this order');
  }

  if (order.paymentStatus === 'PAID') {
    return res.status(200).json({ message: 'Payment already verified', order });
  }

  const expectedSignature = crypto
    .createHmac('sha256', secret)
    .update(`${order.razorpayOrderId}|${razorpay_payment_id}`)
    .digest('hex');

  const sigBuf = Buffer.from(String(razorpay_signature));
  const expBuf = Buffer.from(expectedSignature);
  const isValid =
    order.razorpayOrderId === razorpay_order_id &&
    sigBuf.length === expBuf.length &&
    crypto.timingSafeEqual(sigBuf, expBuf);

  if (!isValid) {
    if (order.paymentStatus === 'PENDING') {
      order.paymentStatus = 'FAILED';
      order.status = 'CANCELLED';
      order.statusHistory.push({
        status: 'CANCELLED',
        note: 'Payment signature verification failed',
      });
      await order.save();
      await releaseOrderStock(order.items);
    }
    res.status(400);
    throw new Error('Payment signature verification failed. Stock has been released.');
  }

  order.paymentStatus = 'PAID';
  order.razorpayPaymentId = razorpay_payment_id;
  order.statusHistory.push({
    status: 'PLACED',
    note: 'Razorpay payment verified',
  });
  await order.save();

  getIO()?.to(`store:${order.store}`).emit('order:new', order);

  res.status(200).json({ message: 'Payment verified', order });
});

/**
 * POST /api/payments/razorpay/fail
 * Marks a PENDING Razorpay order as FAILED/CANCELLED and releases reserved stock
 * when the customer dismisses or fails checkout.
 */
export const failRazorpayPayment = asyncHandler(async (req, res) => {
  const { orderId, reason = 'Payment cancelled or failed' } = req.body;

  const order = await Order.findById(orderId);
  if (!order) {
    res.status(404);
    throw new Error('Order not found');
  }

  if (!order.customer.equals(req.user._id)) {
    res.status(403);
    throw new Error('Access denied to this order');
  }

  // Idempotent guard: only release stock once if still PENDING
  if (order.paymentStatus === 'PENDING') {
    order.paymentStatus = 'FAILED';
    order.status = 'CANCELLED';
    order.statusHistory.push({ status: 'CANCELLED', note: reason });
    await order.save();
    await releaseOrderStock(order.items);
  }

  res.status(200).json({ message: 'Payment marked failed and stock released', order });
});
