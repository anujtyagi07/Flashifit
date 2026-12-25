import Order from '../models/Order.js';
import Rider from '../models/Rider.js';
import Store, { APPROVAL_STATUSES } from '../models/Store.js';
import User from '../models/User.js';
import asyncHandler from '../utils/asyncHandler.js';
import { releaseOrderStock } from '../utils/stockHelper.js';
import { getIO } from '../socket.js';

/**
 * GET /api/admin/stats
 * Returns high-level platform metrics for the Admin overview.
 */
export const getAdminStats = asyncHandler(async (req, res) => {
  const [
    totalUsers,
    totalStores,
    pendingStores,
    totalRiders,
    pendingRiders,
    totalOrders,
    revenueAgg,
  ] = await Promise.all([
    User.countDocuments(),
    Store.countDocuments(),
    Store.countDocuments({ status: 'PENDING' }),
    Rider.countDocuments(),
    Rider.countDocuments({ status: 'PENDING' }),
    Order.countDocuments(),
    Order.aggregate([
      { $match: { status: { $ne: 'CANCELLED' } } },
      { $group: { _id: null, totalRevenue: { $sum: '$totalAmount' } } },
    ]),
  ]);

  res.status(200).json({
    stats: {
      totalUsers,
      totalStores,
      pendingStores,
      totalRiders,
      pendingRiders,
      totalOrders,
      totalRevenue: revenueAgg[0]?.totalRevenue || 0,
    },
  });
});

/**
 * GET /api/admin/users
 * Lists all users (without passwords).
 */
export const listUsers = asyncHandler(async (req, res) => {
  const users = await User.find().sort({ createdAt: -1 });
  res.status(200).json({ users });
});

/**
 * PATCH /api/admin/users/:id/block
 * Blocks or unblocks a user account (prevents admin from blocking themselves).
 */
export const toggleUserBlock = asyncHandler(async (req, res) => {
  if (req.params.id === req.user._id.toString()) {
    res.status(400);
    throw new Error('You cannot block your own admin account');
  }

  const user = await User.findById(req.params.id);
  if (!user) {
    res.status(404);
    throw new Error('User not found');
  }

  user.isBlocked =
    typeof req.body.isBlocked === 'boolean' ? req.body.isBlocked : !user.isBlocked;
  await user.save();

  res.status(200).json({
    message: `User ${user.isBlocked ? 'blocked' : 'unblocked'}`,
    user,
  });
});

/**
 * GET /api/admin/orders?status=PLACED
 * Lists all orders across Delhi NCR.
 */
export const listAllOrders = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.status && req.query.status !== 'ALL') {
    filter.status = req.query.status.toUpperCase();
  }

  const orders = await Order.find(filter)
    .populate('customer', 'name email')
    .populate('store', 'name city pincode')
    .sort({ createdAt: -1 });

  res.status(200).json({ orders });
});

/**
 * PATCH /api/admin/orders/:id/cancel
 * Admin can cancel any order before DELIVERED and restore stock.
 */
export const cancelOrderByAdmin = asyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.id);
  if (!order) {
    res.status(404);
    throw new Error('Order not found');
  }

  if (['DELIVERED', 'CANCELLED'].includes(order.status)) {
    res.status(400);
    throw new Error(`Order is already ${order.status}`);
  }

  order.status = 'CANCELLED';
  order.statusHistory.push({
    status: 'CANCELLED',
    note: req.body.note || 'Cancelled by Admin',
  });
  await order.save();

  await releaseOrderStock(order.items);

  getIO()?.to(`order:${order._id}`).emit('order:updated', {
    orderId: order._id,
    status: order.status,
  });

  res.status(200).json({ message: 'Order cancelled by Admin', order });
});

/**
 * GET /api/admin/stores?status=PENDING
 */
export const listStores = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.status && APPROVAL_STATUSES.includes(req.query.status.toUpperCase())) {
    filter.status = req.query.status.toUpperCase();
  }

  const stores = await Store.find(filter)
    .populate('owner', 'name email phone')
    .sort({ createdAt: -1 });

  res.status(200).json({ stores });
});

/**
 * PATCH /api/admin/stores/:id/status
 */
export const updateStoreStatus = asyncHandler(async (req, res) => {
  const { status, statusNote = '' } = req.body;
  const normalizedStatus = String(status || '').toUpperCase();

  if (!APPROVAL_STATUSES.includes(normalizedStatus)) {
    res.status(400);
    throw new Error('Status must be PENDING, APPROVED, or BLOCKED');
  }

  const store = await Store.findByIdAndUpdate(
    req.params.id,
    { status: normalizedStatus, statusNote: statusNote.trim() },
    { new: true }
  ).populate('owner', 'name email phone');

  if (!store) {
    res.status(404);
    throw new Error('Store not found');
  }

  res.status(200).json({
    message: `Store ${normalizedStatus.toLowerCase()}`,
    store,
  });
});

/**
 * GET /api/admin/riders?status=PENDING
 */
export const listRiders = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.status && APPROVAL_STATUSES.includes(req.query.status.toUpperCase())) {
    filter.status = req.query.status.toUpperCase();
  }

  const riders = await Rider.find(filter)
    .populate('user', 'name email phone')
    .sort({ createdAt: -1 });

  res.status(200).json({ riders });
});

/**
 * PATCH /api/admin/riders/:id/status
 */
export const updateRiderStatus = asyncHandler(async (req, res) => {
  const { status, statusNote = '' } = req.body;
  const normalizedStatus = String(status || '').toUpperCase();

  if (!APPROVAL_STATUSES.includes(normalizedStatus)) {
    res.status(400);
    throw new Error('Status must be PENDING, APPROVED, or BLOCKED');
  }

  const update = { status: normalizedStatus, statusNote: statusNote.trim() };
  if (normalizedStatus !== 'APPROVED') {
    update.isOnline = false;
  }

  const rider = await Rider.findByIdAndUpdate(req.params.id, update, { new: true })
    .populate('user', 'name email phone');

  if (!rider) {
    res.status(404);
    throw new Error('Rider not found');
  }

  res.status(200).json({
    message: `Rider ${normalizedStatus.toLowerCase()}`,
    rider,
  });
});
