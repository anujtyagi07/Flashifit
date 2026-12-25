import Order from '../models/Order.js';
import Rider, { VEHICLE_TYPES } from '../models/Rider.js';
import asyncHandler from '../utils/asyncHandler.js';
import { lookupNcrPincode } from '../utils/ncrPincodes.js';
import { getIO } from '../socket.js';

const RIDER_ALLOWED_TRANSITIONS = {
  PACKED: 'PICKED_UP',
  PICKED_UP: 'DELIVERED',
};

const getApprovedRider = async (userId, res) => {
  const rider = await Rider.findOne({ user: userId });
  if (!rider) {
    res.status(404);
    throw new Error('Complete rider registration first');
  }
  if (rider.status !== 'APPROVED') {
    res.status(403);
    throw new Error(`Rider status is ${rider.status}. Admin approval required.`);
  }
  return rider;
};

/**
 * POST /api/riders/register
 * Allows a RIDER user to submit their delivery profile for Admin approval.
 */
export const registerRider = asyncHandler(async (req, res) => {
  const { vehicleType, vehicleNumber, licenseNumber, pincode } = req.body;

  if (!vehicleType || !pincode) {
    res.status(400);
    throw new Error('Vehicle type and Delhi NCR pincode are required');
  }

  const normalizedVehicle = String(vehicleType).toUpperCase();
  if (!VEHICLE_TYPES.includes(normalizedVehicle)) {
    res.status(400);
    throw new Error('Vehicle type must be BIKE, SCOOTER, or CYCLE');
  }

  if (normalizedVehicle !== 'CYCLE' && !vehicleNumber?.trim()) {
    res.status(400);
    throw new Error('Vehicle number is required for bikes and scooters');
  }

  const pinInfo = lookupNcrPincode(pincode);
  if (!pinInfo.valid) {
    res.status(400);
    throw new Error(pinInfo.message);
  }

  const existing = await Rider.findOne({ user: req.user._id });
  if (existing) {
    res.status(409);
    throw new Error('You have already registered a rider profile');
  }

  const rider = await Rider.create({
    user: req.user._id,
    vehicleType: normalizedVehicle,
    vehicleNumber: vehicleNumber?.trim().toUpperCase() || '',
    licenseNumber: licenseNumber?.trim().toUpperCase() || '',
    pincode: pinInfo.pincode,
    city: pinInfo.city,
    status: 'PENDING',
  });

  res.status(201).json({
    message: 'Rider profile submitted and awaiting admin approval',
    rider,
  });
});

/**
 * GET /api/riders/me
 * Returns the authenticated rider's own profile.
 */
export const getMyRider = asyncHandler(async (req, res) => {
  const rider = await Rider.findOne({ user: req.user._id });
  if (!rider) {
    res.status(404);
    throw new Error('No rider profile found. Please complete rider registration.');
  }
  res.status(200).json({ rider });
});

/**
 * PATCH /api/riders/availability
 * Toggles rider online/offline status (only APPROVED riders).
 */
export const toggleAvailability = asyncHandler(async (req, res) => {
  const rider = await getApprovedRider(req.user._id, res);
  const { isOnline } = req.body;

  rider.isOnline = typeof isOnline === 'boolean' ? isOnline : !rider.isOnline;
  await rider.save();

  res.status(200).json({ rider });
});

/**
 * GET /api/riders/orders/available
 * Lists PACKED orders waiting for a rider (requires APPROVED & online rider).
 */
export const getAvailableOrders = asyncHandler(async (req, res) => {
  const rider = await getApprovedRider(req.user._id, res);
  if (!rider.isOnline) {
    return res.status(200).json({ rider, orders: [] });
  }

  const orders = await Order.find({ status: 'PACKED', rider: null })
    .populate('store', 'name address city pincode')
    .sort({ createdAt: 1 });

  res.status(200).json({ rider, orders });
});

/**
 * GET /api/riders/orders/mine
 * Lists orders assigned to the logged-in rider.
 */
export const getMyDeliveries = asyncHandler(async (req, res) => {
  const rider = await getApprovedRider(req.user._id, res);

  const orders = await Order.find({ rider: rider._id })
    .populate('store', 'name address city pincode')
    .populate('customer', 'name phone')
    .sort({ updatedAt: -1 });

  res.status(200).json({ rider, orders });
});

/**
 * POST /api/riders/orders/:id/accept
 * Atomically claims a PACKED order so only ONE rider can win even under concurrent clicks.
 */
export const acceptDeliveryOrder = asyncHandler(async (req, res) => {
  const rider = await getApprovedRider(req.user._id, res);
  if (!rider.isOnline) {
    res.status(400);
    throw new Error('Go online first to accept orders');
  }

  const order = await Order.findOneAndUpdate(
    { _id: req.params.id, status: 'PACKED', rider: null },
    {
      $set: { rider: rider._id },
      $push: {
        statusHistory: {
          status: 'PACKED',
          note: `Rider ${req.user.name} assigned`,
        },
      },
    },
    { new: true }
  )
    .populate('store', 'name address city pincode')
    .populate('customer', 'name phone');

  if (!order) {
    res.status(409);
    throw new Error('Order has already been claimed by another rider or is no longer ready');
  }

  getIO()?.to('riders:ncr').emit('order:claimed', { orderId: order._id });
  getIO()?.to(`order:${order._id}`).emit('order:updated', {
    orderId: order._id,
    status: order.status,
  });

  res.status(200).json({ message: 'Order claimed', order });
});

/**
 * PATCH /api/riders/orders/:id/status
 * Advances assigned order: PACKED -> PICKED_UP -> DELIVERED.
 */
export const updateDeliveryStatus = asyncHandler(async (req, res) => {
  const rider = await getApprovedRider(req.user._id, res);
  const nextStatus = String(req.body.status || '').toUpperCase();

  const order = await Order.findById(req.params.id);
  if (!order) {
    res.status(404);
    throw new Error('Order not found');
  }

  if (!order.rider || !order.rider.equals(rider._id)) {
    res.status(403);
    throw new Error('You can only update orders assigned to you');
  }

  const expectedNext = RIDER_ALLOWED_TRANSITIONS[order.status];
  if (nextStatus !== expectedNext) {
    res.status(400);
    throw new Error(`Invalid transition from ${order.status} to ${nextStatus}`);
  }

  order.status = nextStatus;
  if (nextStatus === 'DELIVERED' && order.paymentMethod === 'COD') {
    order.paymentStatus = 'PAID';
  }
  order.statusHistory.push({
    status: nextStatus,
    note: nextStatus === 'PICKED_UP' ? 'Picked up by rider' : 'Delivered to customer',
  });
  await order.save();

  getIO()?.to(`order:${order._id}`).emit('order:updated', {
    orderId: order._id,
    status: order.status,
  });

  res.status(200).json({ message: `Order ${nextStatus.toLowerCase()}`, order });
});
