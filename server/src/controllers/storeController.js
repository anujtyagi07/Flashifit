import Store, { STORE_TYPES } from '../models/Store.js';
import asyncHandler from '../utils/asyncHandler.js';
import { calculateDistanceKm } from '../utils/distance.js';
import { lookupNcrPincode } from '../utils/ncrPincodes.js';

/**
 * POST /api/stores/register
 * Allows a STORE user to submit their store profile for Admin approval.
 */
export const registerStore = asyncHandler(async (req, res) => {
  const { name, type, address, pincode } = req.body;

  if (!name?.trim() || !type || !address?.trim() || !pincode) {
    res.status(400);
    throw new Error('Store name, type, address, and Delhi NCR pincode are required');
  }

  const normalizedType = String(type).toUpperCase();
  if (!STORE_TYPES.includes(normalizedType)) {
    res.status(400);
    throw new Error('Store type must be DARK_STORE or REGULAR_SHOP');
  }

  const pinInfo = lookupNcrPincode(pincode);
  if (!pinInfo.valid) {
    res.status(400);
    throw new Error(pinInfo.message);
  }

  const existing = await Store.findOne({ owner: req.user._id });
  if (existing) {
    res.status(409);
    throw new Error('You have already registered a store');
  }

  const store = await Store.create({
    owner: req.user._id,
    name: name.trim(),
    type: normalizedType,
    address: address.trim(),
    pincode: pinInfo.pincode,
    city: pinInfo.city,
    location: { lat: pinInfo.lat, lng: pinInfo.lng },
    status: 'PENDING',
  });

  res.status(201).json({
    message: 'Store registered and awaiting admin approval',
    store,
  });
});

/**
 * GET /api/stores/me
 * Returns the authenticated store owner's own store profile.
 */
export const getMyStore = asyncHandler(async (req, res) => {
  const store = await Store.findOne({ owner: req.user._id });
  if (!store) {
    res.status(404);
    throw new Error('No store profile found. Please complete store registration.');
  }
  res.status(200).json({ store });
});

/**
 * GET /api/stores/pincode/:pincode
 * Public check for whether a pincode is serviceable in Delhi NCR.
 */
export const checkPincode = (req, res) => {
  const pinInfo = lookupNcrPincode(req.params.pincode);
  if (!pinInfo.valid) {
    res.status(400);
    throw new Error(pinInfo.message);
  }
  res.status(200).json({ location: pinInfo });
};

/**
 * GET /api/stores/nearby?pincode=110016
 * Returns only APPROVED stores within deliveryRadiusKm of the customer's NCR pincode.
 */
export const getNearbyStores = asyncHandler(async (req, res) => {
  const pinInfo = lookupNcrPincode(req.query.pincode);
  if (!pinInfo.valid) {
    res.status(400);
    throw new Error(pinInfo.message);
  }

  const approvedStores = await Store.find({ status: 'APPROVED' }).lean();

  const nearbyStores = approvedStores
    .map((store) => {
      const distanceKm = calculateDistanceKm(
        pinInfo.lat,
        pinInfo.lng,
        store.location.lat,
        store.location.lng
      );
      const etaMinutes = Math.max(12, Math.round(10 + distanceKm * 3));
      return { ...store, distanceKm, etaMinutes };
    })
    .filter((store) => store.distanceKm <= store.deliveryRadiusKm)
    .sort((a, b) => a.distanceKm - b.distanceKm);

  res.status(200).json({
    location: pinInfo,
    stores: nearbyStores,
  });
});
