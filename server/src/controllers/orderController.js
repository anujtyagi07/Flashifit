import Order from '../models/Order.js';
import Rider from '../models/Rider.js';
import Store from '../models/Store.js';
import asyncHandler from '../utils/asyncHandler.js';
import { prepareAndReserveOrder } from '../utils/orderBuilder.js';
import { releaseOrderStock } from '../utils/stockHelper.js';
import { getIO } from '../socket.js';

const CUSTOMER_CANCELLABLE_STATUSES = ['PLACED', 'ACCEPTED'];
const STORE_ALLOWED_TRANSITIONS = {
  PLACED: ['ACCEPTED', 'CANCELLED'],
  ACCEPTED: ['PACKED', 'CANCELLED'],
};

/**
 * POST /api/orders
 * Creates a Cash on Delivery (COD) order.
 */
export const createCodOrder = asyncHandler(async (req, res) => {
  let prepared;
  try {
    prepared = await prepareAndReserveOrder(req.body);
  } catch (err) {
    res.status(err.statusCode || 400);
    throw err;
  }

  try {
    const order = await Order.create({
      customer: req.user._id,
      store: prepared.store._id,
      items: prepared.normalizedItems,
      deliveryAddress: prepared.formattedAddress,
      subtotal: prepared.subtotal,
      deliveryFee: prepared.deliveryFee,
      totalAmount: prepared.totalAmount,
      paymentMethod: 'COD',
      paymentStatus: 'PENDING',
      status: 'PLACED',
      statusHistory: [{ status: 'PLACED', note: 'Order placed with Cash on Delivery' }],
    });

    getIO()?.to(`store:${prepared.store._id}`).emit('order:new', order);

    res.status(201).json({ order });
  } catch (err) {
    await releaseOrderStock(prepared.normalizedItems);
    throw err;
  }
});

/**
 * GET /api/orders/mine
 * Returns logged-in customer's order history.
 */
export const getMyOrders = asyncHandler(async (req, res) => {
  const orders = await Order.find({ customer: req.user._id })
    .populate('store', 'name type city pincode')
    .sort({ createdAt: -1 });

  res.status(200).json({ orders });
});

/**
 * GET /api/orders/:id
 * Returns a single order if the requester is its customer, store owner, assigned rider, or admin.
 */
export const getOrderById = asyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.id)
    .populate('store', 'name type address city pincode owner')
    .populate('customer', 'name email phone')
    .populate({ path: 'rider', populate: { path: 'user', select: 'name phone' } });

  if (!order) {
    res.status(404);
    throw new Error('Order not found');
  }

  const userId = req.user._id.toString();
  const isCustomer = order.customer._id.toString() === userId;
  const isStoreOwner = order.store?.owner?.toString() === userId;
  const isAdmin = req.user.role === 'ADMIN';

  let isAssignedRider = false;
  if (req.user.role === 'RIDER' && order.rider) {
    const riderProfile = await Rider.findOne({ user: req.user._id });
    isAssignedRider = riderProfile && order.rider._id.equals(riderProfile._id);
  }

  if (!isCustomer && !isStoreOwner && !isAssignedRider && !isAdmin) {
    res.status(403);
    throw new Error('Access denied to this order');
  }

  res.status(200).json({ order });
});

/**
 * PATCH /api/orders/:id/cancel
 * Customer can cancel their own order while status is PLACED or ACCEPTED.
 * Restores stock to product variants.
 */
export const cancelOrderByCustomer = asyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.id);

  if (!order) {
    res.status(404);
    throw new Error('Order not found');
  }

  if (!order.customer.equals(req.user._id)) {
    res.status(403);
    throw new Error('You can only cancel your own orders');
  }

  if (!CUSTOMER_CANCELLABLE_STATUSES.includes(order.status)) {
    res.status(400);
    throw new Error(`Order cannot be cancelled once it is ${order.status}`);
  }

  order.status = 'CANCELLED';
  order.statusHistory.push({
    status: 'CANCELLED',
    note: 'Cancelled by customer',
  });
  await order.save();

  await releaseOrderStock(order.items);

  getIO()?.to(`order:${order._id}`).emit('order:updated', {
    orderId: order._id,
    status: order.status,
  });

  res.status(200).json({ message: 'Order cancelled and stock restored', order });
});

/**
 * GET /api/orders/store/mine?status=PLACED
 * Returns orders belonging to the logged-in store owner's store.
 */
export const getStoreOrders = asyncHandler(async (req, res) => {
  const store = await Store.findOne({ owner: req.user._id });
  if (!store) {
    res.status(404);
    throw new Error('No store found for this account');
  }

  const filter = {
    store: store._id,
    // Hide unpaid Razorpay orders that haven't completed verification yet
    $or: [{ paymentMethod: 'COD' }, { paymentStatus: { $ne: 'PENDING' } }],
  };

  if (req.query.status && req.query.status !== 'ALL') {
    filter.status = req.query.status.toUpperCase();
  }

  const orders = await Order.find(filter)
    .populate('customer', 'name phone')
    .sort({ createdAt: -1 });

  res.status(200).json({ store, orders });
});

/**
 * PATCH /api/orders/:id/store-status
 * Store accepts, packs, or cancels (while PLACED/ACCEPTED) its own order.
 */
export const updateStoreOrderStatus = asyncHandler(async (req, res) => {
  const { status, note = '' } = req.body;
  const nextStatus = String(status || '').toUpperCase();

  const store = await Store.findOne({ owner: req.user._id });
  if (!store) {
    res.status(404);
    throw new Error('No store found for this account');
  }

  const order = await Order.findById(req.params.id);
  if (!order) {
    res.status(404);
    throw new Error('Order not found');
  }

  if (!order.store.equals(store._id)) {
    res.status(403);
    throw new Error('You can only manage orders for your own store');
  }

  if (order.paymentMethod === 'RAZORPAY' && order.paymentStatus !== 'PAID') {
    res.status(400);
    throw new Error('Cannot process an unpaid Razorpay order');
  }

  const allowedNext = STORE_ALLOWED_TRANSITIONS[order.status] || [];
  if (!allowedNext.includes(nextStatus)) {
    res.status(400);
    throw new Error(`Invalid transition from ${order.status} to ${nextStatus}`);
  }

  order.status = nextStatus;
  order.statusHistory.push({
    status: nextStatus,
    note: note.trim() || `Marked ${nextStatus} by store`,
  });
  await order.save();

  if (nextStatus === 'CANCELLED') {
    await releaseOrderStock(order.items);
  }

  getIO()?.to(`order:${order._id}`).emit('order:updated', {
    orderId: order._id,
    status: order.status,
  });

  if (nextStatus === 'PACKED') {
    getIO()?.to('riders:ncr').emit('order:ready', {
      orderId: order._id,
      storeName: store.name,
      city: store.city,
    });
  }

  res.status(200).json({ message: `Order ${nextStatus.toLowerCase()}`, order });
});
